const path = require('path');
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const dotenv = require('dotenv');

dotenv.config({ path: path.resolve(__dirname, '../../.env') });
dotenv.config();

const {
  DEALERSHIPS_DATA,
  CUSTOMER_SEGMENTS,
  VEHICLE_MAKES,
  VEHICLE_MODELS_BY_MAKE,
  FUEL_TYPES,
  TRANSMISSION_TYPES,
  SERVICE_TYPES,
  CHANNEL_TYPES,
  APPOINTMENT_CHANNELS,
  CAMPAIGN_TYPES,
  OFFER_TYPES,
  DATASET_SIZES,
  ROLES,
} = require('../config/constants');

const Dealership = require('../models/Dealership');
const User = require('../models/User');
const Customer = require('../models/Customer');
const Vehicle = require('../models/Vehicle');
const ServiceOrder = require('../models/ServiceOrder');
const Appointment = require('../models/Appointment');
const Campaign = require('../models/Campaign');
const CampaignResponse = require('../models/CampaignResponse');
const Intervention = require('../models/Intervention');
const AuditLog = require('../models/AuditLog');
const ModelRun = require('../models/ModelRun');

const riskEngine = require('../services/riskEngine');
const revenueEngine = require('../services/revenueEngine');
const recommendationEngine = require('../services/recommendationEngine');
const modelEvaluator = require('../services/modelEvaluator');
const logisticRiskTrainer = require('../services/logisticRiskTrainer');

const FIRST_NAMES = [
  'Aarav', 'Vivaan', 'Aditya', 'Vihaan', 'Arjun', 'Sai', 'Reyansh', 'Ayaan', 'Krishna', 'Ishaan',
  'Rohan', 'Karthik', 'Siddharth', 'Nikhil', 'Pranav', 'Harsha', 'Varun', 'Teja', 'Surya', 'Manish',
  'Ananya', 'Diya', 'Saanvi', 'Aadhya', 'Kavya', 'Meera', 'Neha', 'Pooja', 'Sneha', 'Divya',
  'Shruti', 'Lakshmi', 'Padma', 'Swathi', 'Deepika', 'Ritu', 'Nandini', 'Bhavana', 'Keerthi', 'Rashmi',
];

const LAST_NAMES = [
  'Sharma', 'Verma', 'Rao', 'Reddy', 'Patel', 'Nair', 'Kulkarni', 'Iyer', 'Menon', 'Gupta',
  'Joshi', 'Deshmukh', 'Choudhary', 'Naidu', 'Goud', 'Babu', 'Prasad', 'Murthy', 'Kaur', 'Singh',
  'Mehta', 'Kapoor', 'Malhotra', 'Agarwal', 'Bhat', 'Shetty', 'Raju', 'Sastry', 'Chatterjee', 'Banerjee',
];

const CITIES_BY_DEALERSHIP = {
  'DLR-HYD-01': ['Hyderabad', 'Secunderabad', 'Madhapur', 'Gachibowli', 'Kukatpally'],
  'DLR-WGL-02': ['Warangal', 'Hanamkonda', 'Kazipet', 'Karimnagar', 'Khammam'],
  'DLR-VJA-03': ['Vijayawada', 'Guntur', 'Mangalagiri', 'Eluru', 'Rajahmundry'],
};

const TECH_IDS = [
  'TECH-01', 'TECH-02', 'TECH-03', 'TECH-04', 'TECH-05',
  'TECH-06', 'TECH-07', 'TECH-08', 'TECH-09', 'TECH-10',
];

// Deterministic Mulberry32 PRNG
const createPRNG = (seed = 20261127) => {
  let a = seed >>> 0;
  return () => {
    a += 0x6d2b79f5;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

const padNum = (num, width = 4) => String(num).padStart(width, '0');

const pick = (rng, arr) => arr[Math.floor(rng() * arr.length)];

const randInt = (rng, min, max) => Math.floor(rng() * (max - min + 1)) + min;

const daysAgo = (days, refDate = new Date()) =>
  new Date(refDate.getTime() - days * 24 * 60 * 60 * 1000);

const daysAhead = (days, refDate = new Date()) =>
  new Date(refDate.getTime() + days * 24 * 60 * 60 * 1000);

const maskPhone = (rng) => {
  const lead = pick(rng, ['98', '99', '97', '96', '94', '91', '88', '77']);
  const tail = padNum(randInt(rng, 10, 99), 2);
  return `+91-${lead}XXX-XX${tail}`;
};

const maskEmail = (firstName, lastName, idx) => {
  const cleanFirst = firstName.toLowerCase().replace(/[^a-z]/g, '');
  const prefix = (cleanFirst + lastName.toLowerCase()).slice(0, 4).padEnd(3, 'x');
  const domains = ['gmail.com', 'yahoo.in', 'outlook.com'];
  return `${prefix}****@${domains[idx % domains.length]}`;
};

const insertInBatches = async (Model, docs, batchSize = 1500) => {
  for (let i = 0; i < docs.length; i += batchSize) {
    const chunk = docs.slice(i, i + batchSize);
    await Model.insertMany(chunk, { ordered: false });
  }
};

const parseCliArgs = () => {
  const args = process.argv.slice(2);
  let size = 'demo';
  let force = false;

  args.forEach((arg) => {
    if (arg.startsWith('--size=')) {
      size = arg.split('=')[1].trim().toLowerCase();
    } else if (arg === '--force' || arg === '-f') {
      force = true;
    }
  });

  if (!DATASET_SIZES[size]) {
    console.warn(`Unknown dataset size "${size}", defaulting to "demo".`);
    size = 'demo';
  }

  return { size, force };
};

const buildDemoScenarioData = (refDate) => {
  // 1. Priya Sharma: High risk, WhatsApp, Convenience Seeker, Pickup & Delivery
  // 2. Rahul Verma: First-time buyer
  // 3. Anita Rao: No-show recovery (3 no-shows -> High risk)
  const demoCustomers = [
    {
      customerId: 'CUST-DEMO-001',
      firstName: 'Priya',
      lastName: 'Sharma',
      phoneMasked: '+91-98XXX-XX101',
      emailMasked: 'priy****@gmail.com',
      city: 'Hyderabad',
      dealershipId: 'DLR-HYD-01',
      customerSegment: 'Convenience Seeker',
      acquisitionDate: daysAgo(980, refDate),
      preferredChannel: 'WhatsApp',
      marketingConsent: true,
      optOut: false,
      lifetimeValue: 48500,
      customerStatus: 'At Risk',
      riskScore: 0.78,
      riskBand: 'High',
      revenueAtRisk: 18500,
      recommendedAction: 'Pickup & Delivery',
    },
    {
      customerId: 'CUST-DEMO-002',
      firstName: 'Rahul',
      lastName: 'Verma',
      phoneMasked: '+91-97XXX-XX202',
      emailMasked: 'rahu****@gmail.com',
      city: 'Hyderabad',
      dealershipId: 'DLR-HYD-01',
      customerSegment: 'First-Time Buyer',
      acquisitionDate: daysAgo(210, refDate),
      preferredChannel: 'WhatsApp',
      marketingConsent: true,
      optOut: false,
      lifetimeValue: 6400,
      customerStatus: 'Active',
      riskScore: 0.45,
      riskBand: 'Medium',
      revenueAtRisk: 9500,
      recommendedAction: 'Advisor Personal Call',
    },
    {
      customerId: 'CUST-DEMO-003',
      firstName: 'Anita',
      lastName: 'Rao',
      phoneMasked: '+91-99XXX-XX303',
      emailMasked: 'anit****@gmail.com',
      city: 'Vijayawada',
      dealershipId: 'DLR-VJA-03',
      customerSegment: 'Convenience Seeker',
      acquisitionDate: daysAgo(840, refDate),
      preferredChannel: 'WhatsApp',
      marketingConsent: true,
      optOut: false,
      lifetimeValue: 34200,
      customerStatus: 'At Risk',
      riskScore: 0.84,
      riskBand: 'High',
      revenueAtRisk: 21000,
      recommendedAction: 'Pickup & Delivery',
    },
  ];

  const demoVehicles = [
    {
      vehicleId: 'VEH-DEMO-001',
      customerId: 'CUST-DEMO-001',
      make: 'Hyundai',
      model: 'Creta',
      variant: 'SX(O) IVT',
      modelYear: 2021,
      fuelType: 'Petrol',
      transmission: 'Automatic',
      purchaseDate: daysAgo(1020, refDate),
      purchasePrice: 1890000,
      currentMileage: 51400,
      warrantyEndDate: daysAgo(160, refDate),
      vehicleSegment: 'Mid',
    },
    {
      vehicleId: 'VEH-DEMO-002',
      customerId: 'CUST-DEMO-002',
      make: 'Tata',
      model: 'Nexon',
      variant: 'Fearless+ S',
      modelYear: refDate.getFullYear(),
      fuelType: 'Petrol',
      transmission: 'AMT',
      purchaseDate: daysAgo(210, refDate),
      purchasePrice: 1480000,
      currentMileage: 8900,
      warrantyEndDate: daysAhead(885, refDate),
      vehicleSegment: 'Mid',
    },
    {
      vehicleId: 'VEH-DEMO-003',
      customerId: 'CUST-DEMO-003',
      make: 'Honda',
      model: 'City',
      variant: 'ZX e:HEV',
      modelYear: 2022,
      fuelType: 'Hybrid',
      transmission: 'CVT',
      purchaseDate: daysAgo(840, refDate),
      purchasePrice: 1950000,
      currentMileage: 37400,
      warrantyEndDate: daysAhead(255, refDate),
      vehicleSegment: 'Mid',
    },
  ];

  const demoServiceOrders = [
    // Priya Sharma: overdue 375 days + declined brake work
    {
      serviceOrderId: 'SO-DEMO-001',
      customerId: 'CUST-DEMO-001',
      vehicleId: 'VEH-DEMO-001',
      dealershipId: 'DLR-HYD-01',
      serviceDate: daysAgo(720, refDate),
      serviceType: 'Periodic Maintenance',
      mileageAtService: 22100,
      laborRevenue: 5400,
      partsRevenue: 11200,
      totalRevenue: 16600,
      technicianId: 'TECH-01',
      serviceStatus: 'Completed',
      customerSatisfactionScore: 4,
      recommendedWorkDeclined: false,
    },
    {
      serviceOrderId: 'SO-DEMO-002',
      customerId: 'CUST-DEMO-001',
      vehicleId: 'VEH-DEMO-001',
      dealershipId: 'DLR-HYD-01',
      serviceDate: daysAgo(550, refDate),
      serviceType: 'AC Service',
      mileageAtService: 29800,
      laborRevenue: 4200,
      partsRevenue: 8900,
      totalRevenue: 13100,
      technicianId: 'TECH-02',
      serviceStatus: 'Completed',
      customerSatisfactionScore: 4,
      recommendedWorkDeclined: false,
    },
    {
      serviceOrderId: 'SO-DEMO-003',
      customerId: 'CUST-DEMO-001',
      vehicleId: 'VEH-DEMO-001',
      dealershipId: 'DLR-HYD-01',
      serviceDate: daysAgo(375, refDate),
      serviceType: 'Periodic Maintenance',
      mileageAtService: 34200,
      laborRevenue: 6200,
      partsRevenue: 12600,
      totalRevenue: 18800,
      technicianId: 'TECH-01',
      serviceStatus: 'Completed',
      customerSatisfactionScore: 2,
      recommendedWorkDeclined: true,
    },
    // Rahul Verma: Free first service 155 days ago
    {
      serviceOrderId: 'SO-DEMO-004',
      customerId: 'CUST-DEMO-002',
      vehicleId: 'VEH-DEMO-002',
      dealershipId: 'DLR-HYD-01',
      serviceDate: daysAgo(155, refDate),
      serviceType: 'Free First Service',
      mileageAtService: 1850,
      laborRevenue: 0,
      partsRevenue: 2400,
      totalRevenue: 2400,
      technicianId: 'TECH-04',
      serviceStatus: 'Completed',
      customerSatisfactionScore: 5,
      recommendedWorkDeclined: false,
    },
    // Anita Rao: service 245 days ago
    {
      serviceOrderId: 'SO-DEMO-005',
      customerId: 'CUST-DEMO-003',
      vehicleId: 'VEH-DEMO-003',
      dealershipId: 'DLR-VJA-03',
      serviceDate: daysAgo(510, refDate),
      serviceType: 'Periodic Maintenance',
      mileageAtService: 17900,
      laborRevenue: 4900,
      partsRevenue: 10800,
      totalRevenue: 15700,
      technicianId: 'TECH-06',
      serviceStatus: 'Completed',
      customerSatisfactionScore: 4,
      recommendedWorkDeclined: false,
    },
    {
      serviceOrderId: 'SO-DEMO-006',
      customerId: 'CUST-DEMO-003',
      vehicleId: 'VEH-DEMO-003',
      dealershipId: 'DLR-VJA-03',
      serviceDate: daysAgo(245, refDate),
      serviceType: 'Brake Service',
      mileageAtService: 26100,
      laborRevenue: 5800,
      partsRevenue: 12700,
      totalRevenue: 18500,
      technicianId: 'TECH-07',
      serviceStatus: 'Completed',
      customerSatisfactionScore: 3,
      recommendedWorkDeclined: true,
    },
  ];

  const demoAppointments = [
    // Priya Sharma: 2 missed appointments (1 no-show, 1 cancelled)
    {
      appointmentId: 'APT-DEMO-001',
      customerId: 'CUST-DEMO-001',
      vehicleId: 'VEH-DEMO-001',
      dealershipId: 'DLR-HYD-01',
      scheduledDate: daysAgo(375, refDate),
      appointmentChannel: 'WhatsApp',
      appointmentStatus: 'Completed',
      noShowFlag: false,
      rescheduleCount: 0,
    },
    {
      appointmentId: 'APT-DEMO-002',
      customerId: 'CUST-DEMO-001',
      vehicleId: 'VEH-DEMO-001',
      dealershipId: 'DLR-HYD-01',
      scheduledDate: daysAgo(90, refDate),
      appointmentChannel: 'WhatsApp',
      appointmentStatus: 'Cancelled',
      noShowFlag: false,
      rescheduleCount: 1,
    },
    {
      appointmentId: 'APT-DEMO-007',
      customerId: 'CUST-DEMO-001',
      vehicleId: 'VEH-DEMO-001',
      dealershipId: 'DLR-HYD-01',
      scheduledDate: daysAgo(45, refDate),
      appointmentChannel: 'WhatsApp',
      appointmentStatus: 'No-show',
      noShowFlag: true,
      rescheduleCount: 1,
    },
    // Rahul Verma: Completed first appointment
    {
      appointmentId: 'APT-DEMO-003',
      customerId: 'CUST-DEMO-002',
      vehicleId: 'VEH-DEMO-002',
      dealershipId: 'DLR-HYD-01',
      scheduledDate: daysAgo(155, refDate),
      appointmentChannel: 'App',
      appointmentStatus: 'Completed',
      noShowFlag: false,
      rescheduleCount: 0,
    },
    // Anita Rao: 3 No-Shows for no-show recovery scenario
    {
      appointmentId: 'APT-DEMO-004',
      customerId: 'CUST-DEMO-003',
      vehicleId: 'VEH-DEMO-003',
      dealershipId: 'DLR-VJA-03',
      scheduledDate: daysAgo(110, refDate),
      appointmentChannel: 'Phone',
      appointmentStatus: 'No-show',
      noShowFlag: true,
      rescheduleCount: 1,
    },
    {
      appointmentId: 'APT-DEMO-005',
      customerId: 'CUST-DEMO-003',
      vehicleId: 'VEH-DEMO-003',
      dealershipId: 'DLR-VJA-03',
      scheduledDate: daysAgo(72, refDate),
      appointmentChannel: 'WhatsApp',
      appointmentStatus: 'No-show',
      noShowFlag: true,
      rescheduleCount: 2,
    },
    {
      appointmentId: 'APT-DEMO-006',
      customerId: 'CUST-DEMO-003',
      vehicleId: 'VEH-DEMO-003',
      dealershipId: 'DLR-VJA-03',
      scheduledDate: daysAgo(28, refDate),
      appointmentChannel: 'WhatsApp',
      appointmentStatus: 'No-show',
      noShowFlag: true,
      rescheduleCount: 1,
    },
  ];

  return {
    demoCustomers,
    demoVehicles,
    demoServiceOrders,
    demoAppointments,
  };
};

const seedDatabase = async ({
  size = 'demo',
  force = false,
  closeConnection = false,
} = {}) => {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('Sample data generation is disabled in production.');
  }

  const counts = DATASET_SIZES[size] || DATASET_SIZES.demo;
  const startTime = Date.now();

  if (mongoose.connection.readyState === 0) {
    const uri = process.env.MONGODB_URI || 'mongodb://localhost:27017/serviceguard';
    await mongoose.connect(uri);
  }

  const existingCustomers = await Customer.countDocuments();
  if (existingCustomers > 0 && !force) {
    console.log(
      `Database already populated (${existingCustomers} customers). Skipping seed (use --force to re-seed).`
    );
    return {
      skipped: true,
      existingCustomers,
    };
  }

  console.log(`Starting ServiceGuard seed [size=${size}, force=${force}]...`);

  // Clear collections cleanly in reverse dependency order
  await Promise.all([
    Dealership.deleteMany({}),
    Customer.deleteMany({}),
    Vehicle.deleteMany({}),
    ServiceOrder.deleteMany({}),
    Appointment.deleteMany({}),
    Campaign.deleteMany({}),
    CampaignResponse.deleteMany({}),
    Intervention.deleteMany({}),
    AuditLog.deleteMany({}),
    ModelRun.deleteMany({}),
  ]);

  const refDate = new Date();
  const rng = createPRNG(20261127 + counts.customers);

  // 1. Dealerships
  await Dealership.insertMany(DEALERSHIPS_DATA);
  console.log(`Seeded ${DEALERSHIPS_DATA.length} dealerships.`);

  // 2. Demo Users (4 roles)
  const passwordHash = await bcrypt.hash('Demo@123', 10);
  const users = [
    {
      name: 'Vikram Mehta',
      email: 'admin@serviceguard.ai',
      passwordHash,
      role: ROLES.ADMIN,
      dealershipId: 'DLR-HYD-01',
    },
    {
      name: 'Rajesh Kulkarni',
      email: 'manager@serviceguard.ai',
      passwordHash,
      role: ROLES.SERVICE_MANAGER,
      dealershipId: 'DLR-HYD-01',
    },
    {
      name: 'Sneha Nair',
      email: 'advisor@serviceguard.ai',
      passwordHash,
      role: ROLES.ADVISOR,
      dealershipId: 'DLR-HYD-01',
    },
    {
      name: 'Arjun Reddy',
      email: 'analyst@serviceguard.ai',
      passwordHash,
      role: ROLES.ANALYST,
      dealershipId: 'ALL',
    },
  ];
  const existingUserCount = await User.countDocuments();
  if (existingUserCount === 0) {
    await User.insertMany(users);
    console.log(`Seeded ${users.length} demo users (password: Demo@123).`);
  } else {
    console.log(`Preserved ${existingUserCount} existing user account(s).`);
  }

  // 3. Customers + Behavioral Archetypes
  const {
    demoCustomers,
    demoVehicles,
    demoServiceOrders,
    demoAppointments,
  } = buildDemoScenarioData(refDate);

  const customers = [...demoCustomers];
  const customerProfileMap = new Map();
  customerProfileMap.set('CUST-DEMO-001', { archetype: 'high_risk' });
  customerProfileMap.set('CUST-DEMO-002', { archetype: 'medium_risk' });
  customerProfileMap.set('CUST-DEMO-003', { archetype: 'high_risk' });

  const dealershipIds = DEALERSHIPS_DATA.map((d) => d.dealershipId);
  const dealershipWeights = [0.46, 0.25, 0.29]; // HYD larger store

  const pickDealership = () => {
    const r = rng();
    if (r < dealershipWeights[0]) return dealershipIds[0];
    if (r < dealershipWeights[0] + dealershipWeights[1]) return dealershipIds[1];
    return dealershipIds[2];
  };

  for (let i = demoCustomers.length; i < counts.customers; i += 1) {
    const firstName = pick(rng, FIRST_NAMES);
    const lastName = pick(rng, LAST_NAMES);
    const dealershipId = pickDealership();
    const city = pick(rng, CITIES_BY_DEALERSHIP[dealershipId]);
    const segment = pick(rng, CUSTOMER_SEGMENTS);

    const archetypeRoll = rng();
    let archetype = 'medium_risk';
    if (archetypeRoll < 0.34) archetype = 'low_risk';
    else if (archetypeRoll > 0.68) archetype = 'high_risk';

    const preferredChannel =
      segment === 'Convenience Seeker'
        ? rng() < 0.68
          ? 'WhatsApp'
          : 'In-App'
        : segment === 'Price-Sensitive'
          ? rng() < 0.55
            ? 'WhatsApp'
            : 'SMS'
          : segment === 'Premium Loyal'
            ? rng() < 0.5
              ? 'Phone Call'
              : 'WhatsApp'
            : pick(rng, CHANNEL_TYPES);

    const optOut = rng() < 0.04;
    const marketingConsent = !optOut && rng() >= 0.05;
    const acquisitionDaysAgo = randInt(rng, 180, 1460);

    const customerId = `CUST-${padNum(i + 1, 5)}`;
    customerProfileMap.set(customerId, { archetype });

    customers.push({
      customerId,
      firstName,
      lastName,
      phoneMasked: maskPhone(rng),
      emailMasked: maskEmail(firstName, lastName, i),
      city,
      dealershipId,
      customerSegment: segment,
      acquisitionDate: daysAgo(acquisitionDaysAgo, refDate),
      preferredChannel,
      marketingConsent,
      optOut,
      lifetimeValue: 0,
      customerStatus:
        archetype === 'high_risk'
          ? rng() < 0.35
            ? 'Dormant'
            : 'At Risk'
          : archetype === 'medium_risk'
            ? 'At Risk'
            : 'Active',
      riskScore: 0.5,
      riskBand: 'Medium',
      revenueAtRisk: 0,
      recommendedAction: '',
    });
  }

  // 4. Vehicles
  const vehicles = [...demoVehicles];
  const primaryVehicleByCustomer = new Map();
  demoVehicles.forEach((v) => primaryVehicleByCustomer.set(v.customerId, v));

  const createVehicleForCustomer = (customer, index) => {
    const make = pick(rng, VEHICLE_MAKES);
    const modelSpec = pick(rng, VEHICLE_MODELS_BY_MAKE[make]);
    const purchaseDays = Math.min(
      1460,
      Math.max(
        90,
        Math.round(
          (refDate.getTime() - new Date(customer.acquisitionDate).getTime()) /
            (1000 * 60 * 60 * 24)
        )
      )
    );
    const purchaseDate = daysAgo(purchaseDays, refDate);
    const modelYear = purchaseDate.getFullYear();
    const ageYears = Math.max(0.25, purchaseDays / 365);
    const archetype = customerProfileMap.get(customer.customerId)?.archetype || 'medium_risk';

    // High-risk vehicles tend to have higher annual running / overdue mileage
    const annualKm =
      archetype === 'high_risk'
        ? randInt(rng, 14000, 24000)
        : archetype === 'medium_risk'
          ? randInt(rng, 10000, 16500)
          : randInt(rng, 7000, 13000);

    const currentMileage = Math.round(ageYears * annualKm);
    const warrantyYears = rng() < 0.65 ? 3 : 2;
    const warrantyEndDate = new Date(
      purchaseDate.getTime() + warrantyYears * 365 * 24 * 60 * 60 * 1000
    );

    const fuelType =
      modelSpec.model.includes('EV')
        ? 'Electric'
        : modelSpec.model.includes('Hybrid')
          ? 'Hybrid'
          : pick(rng, ['Petrol', 'Petrol', 'Diesel', 'CNG']);

    const transmission =
      modelSpec.variant.includes('AT') ||
      modelSpec.variant.includes('CVT') ||
      modelSpec.variant.includes('DCT') ||
      modelSpec.variant.includes('IVT') ||
      modelSpec.variant.includes('DSG') ||
      modelSpec.variant.includes('AMT')
        ? pick(rng, ['Automatic', 'CVT', 'DCT', 'AMT'])
        : pick(rng, TRANSMISSION_TYPES);

    return {
      vehicleId: `VEH-${padNum(index + 1, 5)}`,
      customerId: customer.customerId,
      make,
      model: modelSpec.model,
      variant: modelSpec.variant,
      modelYear,
      fuelType,
      transmission,
      purchaseDate,
      purchasePrice: modelSpec.basePrice + randInt(rng, -50000, 90000),
      currentMileage,
      warrantyEndDate,
      vehicleSegment: modelSpec.segment,
    };
  };

  for (let i = demoVehicles.length; i < customers.length; i += 1) {
    const v = createVehicleForCustomer(customers[i], i);
    vehicles.push(v);
    primaryVehicleByCustomer.set(customers[i].customerId, v);
  }

  for (let i = customers.length; i < counts.vehicles; i += 1) {
    const owner = customers[randInt(rng, 3, customers.length - 1)];
    const v = createVehicleForCustomer(owner, i);
    vehicles.push(v);
  }

  // 5. Service Orders (24 months history targeting ~counts.serviceOrders)
  const serviceOrders = [...demoServiceOrders];
  const ordersByCustomer = new Map();
  demoServiceOrders.forEach((o) => {
    if (!ordersByCustomer.has(o.customerId)) ordersByCustomer.set(o.customerId, []);
    ordersByCustomer.get(o.customerId).push(o);
  });

  const segmentSpendBase = {
    Economy: [4800, 9200],
    Mid: [7500, 14500],
    Premium: [12000, 26000],
    Luxury: [22000, 46000],
  };

  const targetAvgOrders = Math.max(2, Math.round(counts.serviceOrders / customers.length));
  let orderCounter = demoServiceOrders.length + 1;

  // First ensure every non-demo customer gets realistic 24-month history tailored to archetype
  for (let i = demoCustomers.length; i < customers.length; i += 1) {
    const customer = customers[i];
    const vehicle = primaryVehicleByCustomer.get(customer.customerId);
    const archetype = customerProfileMap.get(customer.customerId)?.archetype || 'medium_risk';
    const [minSpend, maxSpend] = segmentSpendBase[vehicle.vehicleSegment] || segmentSpendBase.Mid;

    let numOrders;
    let lastServiceDaysAgo;
    if (archetype === 'low_risk') {
      numOrders = randInt(rng, Math.max(3, targetAvgOrders - 1), targetAvgOrders + 2);
      lastServiceDaysAgo = randInt(rng, 18, 125);
    } else if (archetype === 'medium_risk') {
      numOrders = randInt(rng, Math.max(2, targetAvgOrders - 2), targetAvgOrders + 1);
      lastServiceDaysAgo = randInt(rng, 150, 245);
    } else {
      numOrders = randInt(rng, 1, Math.max(2, targetAvgOrders - 1));
      lastServiceDaysAgo = randInt(rng, 265, 520);
    }

    const custOrders = [];
    let totalCustomerSpend = 0;

    for (let j = 0; j < numOrders; j += 1) {
      const daysBack = Math.min(730, lastServiceDaysAgo + j * randInt(rng, 130, 195));
      const serviceDate = daysAgo(daysBack, refDate);
      const mileageRatio = Math.max(0.15, 1 - daysBack / 850);
      const mileageAtService = Math.max(
        1000,
        Math.round(vehicle.currentMileage * mileageRatio)
      );

      const totalRev = randInt(rng, minSpend, maxSpend);
      const laborRev = Math.round(totalRev * (0.34 + rng() * 0.1));
      const partsRev = totalRev - laborRev;

      const csat =
        archetype === 'high_risk'
          ? pick(rng, [1, 2, 2, 3, 4])
          : archetype === 'medium_risk'
            ? pick(rng, [3, 3, 4, 4, 5])
            : pick(rng, [4, 4, 5, 5, 5]);

      const declined =
        archetype === 'high_risk'
          ? rng() < 0.45
          : archetype === 'medium_risk'
            ? rng() < 0.22
            : rng() < 0.06;

      totalCustomerSpend += totalRev;

      const order = {
        serviceOrderId: `SO-${padNum(orderCounter, 6)}`,
        customerId: customer.customerId,
        vehicleId: vehicle.vehicleId,
        dealershipId: customer.dealershipId,
        serviceDate,
        serviceType:
          j === numOrders - 1 && daysBack > 550
            ? 'Free First Service'
            : pick(rng, SERVICE_TYPES),
        mileageAtService,
        laborRevenue: laborRev,
        partsRevenue: partsRev,
        totalRevenue: totalRev,
        technicianId: pick(rng, TECH_IDS),
        serviceStatus: 'Completed',
        customerSatisfactionScore: csat,
        recommendedWorkDeclined: declined,
      };
      orderCounter += 1;
      custOrders.push(order);
      serviceOrders.push(order);
    }

    customer.lifetimeValue = totalCustomerSpend;
    ordersByCustomer.set(customer.customerId, custOrders);
  }

  // Top up serviceOrders to match exact target counts.serviceOrders if needed
  while (serviceOrders.length < counts.serviceOrders) {
    const customer = customers[randInt(rng, 3, customers.length - 1)];
    const vehicle = primaryVehicleByCustomer.get(customer.customerId);
    const [minSpend, maxSpend] = segmentSpendBase[vehicle.vehicleSegment] || segmentSpendBase.Mid;
    const totalRev = randInt(rng, minSpend, maxSpend);
    const laborRev = Math.round(totalRev * 0.36);
    const daysBack = randInt(rng, 220, 725);

    const order = {
      serviceOrderId: `SO-${padNum(orderCounter, 6)}`,
      customerId: customer.customerId,
      vehicleId: vehicle.vehicleId,
      dealershipId: customer.dealershipId,
      serviceDate: daysAgo(daysBack, refDate),
      serviceType: pick(rng, SERVICE_TYPES),
      mileageAtService: Math.max(1200, Math.round(vehicle.currentMileage * 0.55)),
      laborRevenue: laborRev,
      partsRevenue: totalRev - laborRev,
      totalRevenue: totalRev,
      technicianId: pick(rng, TECH_IDS),
      serviceStatus: 'Completed',
      customerSatisfactionScore: pick(rng, [3, 4, 4, 5]),
      recommendedWorkDeclined: rng() < 0.15,
    };
    orderCounter += 1;
    serviceOrders.push(order);
    customer.lifetimeValue += totalRev;
    if (!ordersByCustomer.has(customer.customerId)) ordersByCustomer.set(customer.customerId, []);
    ordersByCustomer.get(customer.customerId).push(order);
  }

  // 6. Appointments (targeting counts.appointments)
  const appointments = [...demoAppointments];
  const appointmentsByCustomer = new Map();
  demoAppointments.forEach((a) => {
    if (!appointmentsByCustomer.has(a.customerId)) {
      appointmentsByCustomer.set(a.customerId, []);
    }
    appointmentsByCustomer.get(a.customerId).push(a);
  });

  let aptCounter = demoAppointments.length + 1;
  for (let i = demoCustomers.length; i < customers.length; i += 1) {
    const customer = customers[i];
    const vehicle = primaryVehicleByCustomer.get(customer.customerId);
    const archetype = customerProfileMap.get(customer.customerId)?.archetype || 'medium_risk';
    const custApts = [];

    const numApts = randInt(rng, 2, 4);
    for (let j = 0; j < numApts; j += 1) {
      let status = 'Completed';
      let noShowFlag = false;
      let scheduledDate = daysAgo(randInt(rng, 30, 680), refDate);

      if (j === 0 && archetype === 'low_risk' && rng() < 0.48) {
        status = 'Booked';
        scheduledDate = daysAhead(randInt(rng, 2, 21), refDate);
      } else if (archetype === 'high_risk') {
        const roll = rng();
        if (roll < 0.42) {
          status = 'No-show';
          noShowFlag = true;
        } else if (roll < 0.65) {
          status = 'Cancelled';
        } else if (roll < 0.78) {
          status = 'Rescheduled';
        }
      } else if (archetype === 'medium_risk') {
        const roll = rng();
        if (roll < 0.18) {
          status = 'No-show';
          noShowFlag = true;
        } else if (roll < 0.32) {
          status = 'Rescheduled';
        }
      }

      const apt = {
        appointmentId: `APT-${padNum(aptCounter, 6)}`,
        customerId: customer.customerId,
        vehicleId: vehicle.vehicleId,
        dealershipId: customer.dealershipId,
        scheduledDate,
        appointmentChannel: pick(rng, APPOINTMENT_CHANNELS),
        appointmentStatus: status,
        noShowFlag,
        rescheduleCount: status === 'Rescheduled' ? randInt(rng, 1, 2) : rng() < 0.15 ? 1 : 0,
      };
      aptCounter += 1;
      appointments.push(apt);
      custApts.push(apt);
    }

    appointmentsByCustomer.set(customer.customerId, custApts);
  }

  while (appointments.length < counts.appointments) {
    const customer = customers[randInt(rng, 3, customers.length - 1)];
    const vehicle = primaryVehicleByCustomer.get(customer.customerId);
    const status = pick(rng, ['Completed', 'Completed', 'Rescheduled', 'Cancelled', 'No-show']);
    const apt = {
      appointmentId: `APT-${padNum(aptCounter, 6)}`,
      customerId: customer.customerId,
      vehicleId: vehicle.vehicleId,
      dealershipId: customer.dealershipId,
      scheduledDate: daysAgo(randInt(rng, 20, 700), refDate),
      appointmentChannel: pick(rng, APPOINTMENT_CHANNELS),
      appointmentStatus: status,
      noShowFlag: status === 'No-show',
      rescheduleCount: status === 'Rescheduled' ? 1 : 0,
    };
    aptCounter += 1;
    appointments.push(apt);
    if (!appointmentsByCustomer.has(customer.customerId)) {
      appointmentsByCustomer.set(customer.customerId, []);
    }
    appointmentsByCustomer.get(customer.customerId).push(apt);
  }

  // 7. Campaigns & Campaign Responses (20 campaigns, 15000 responses for demo)
  const campaignTemplates = [
    { name: 'Monsoon AC & Brake Safety Drive', type: 'Seasonal Checkup', channel: 'WhatsApp', offer: 'Free Pickup & Drop', cost: 120 },
    { name: 'Hycross & SUV Preventive Care', type: 'Preventive Retention', channel: 'WhatsApp', offer: 'Complimentary Wash & Checkup', cost: 90 },
    { name: '180-Day Win-Back Privilege', type: 'Win-Back', channel: 'WhatsApp', offer: '15% Service Discount', cost: 450 },
    { name: 'Zero-Wait Express Bay Fest', type: 'Preventive Retention', channel: 'SMS', offer: 'Express 60-Min Bay', cost: 65 },
    { name: 'Extended Warranty Checkup Camp', type: 'Warranty Expiry', channel: 'Phone Call', offer: '10% Service Discount', cost: 220 },
    { name: 'No-Show Doorstep Recovery', type: 'No-Show Recovery', channel: 'WhatsApp', offer: 'Free Pickup & Drop', cost: 320 },
    { name: 'Declined Repair Second-Chance Offer', type: 'Post-Decline Follow-Up', channel: 'Phone Call', offer: '15% Service Discount', cost: 480 },
    { name: 'Apex Rewards Double Points Week', type: 'Preventive Retention', channel: 'Email', offer: '1000 Loyalty Points', cost: 180 },
    { name: 'Summer Cooling & Battery Check', type: 'Seasonal Checkup', channel: 'SMS', offer: 'Complimentary Wash & Checkup', cost: 55 },
    { name: 'Luxury Courtesy Car Concierge', type: 'Win-Back', channel: 'Phone Call', offer: 'Courtesy Loaner Car', cost: 650 },
  ];

  const campaigns = [];
  const campaignResponses = [];
  const responsesByCustomer = new Map();
  let respCounter = 1;

  const responsesPerCampaign = Math.floor(counts.campaignResponses / counts.campaigns);

  for (let c = 0; c < counts.campaigns; c += 1) {
    const tmpl = campaignTemplates[c % campaignTemplates.length];
    const cycleSuffix = c >= campaignTemplates.length ? ` Q${Math.floor(c / 10) + 1}` : '';
    const campaignId = `CMP-${padNum(c + 1, 4)}`;
    const dealershipId = c % 4 === 0 ? 'ALL' : dealershipIds[c % dealershipIds.length];
    const targetSegment = c % 3 === 0 ? 'ALL' : CUSTOMER_SEGMENTS[c % CUSTOMER_SEGMENTS.length];
    const targetRiskBand = c % 2 === 0 ? 'High' : 'Medium';
    const sendDate = daysAgo(randInt(rng, 10, 340), refDate);
    const status = c >= counts.campaigns - 2 ? 'Active' : 'Completed';

    const targetCount =
      c === counts.campaigns - 1
        ? counts.campaignResponses - campaignResponses.length
        : Math.min(customers.length - 3, responsesPerCampaign);

    let totalSent = 0;
    let delivered = 0;
    let opened = 0;
    let clicked = 0;
    let booked = 0;
    let completed = 0;
    let revenueRecovered = 0;

    for (let r = 0; r < targetCount; r += 1) {
      const custIdx = (c * 137 + r * 7) % customers.length;
      const customer = customers[custIdx];
      const vehicle = primaryVehicleByCustomer.get(customer.customerId);
      const archetype = customerProfileMap.get(customer.customerId)?.archetype || 'medium_risk';

      // Segment affinity rules: price-sensitive loves discounts, convenience loves pickup
      let affinityBoost = 0;
      if (
        customer.customerSegment === 'Price-Sensitive' &&
        tmpl.offer.includes('Discount')
      ) {
        affinityBoost = 0.22;
      } else if (
        customer.customerSegment === 'Convenience Seeker' &&
        (tmpl.offer.includes('Pickup') || tmpl.offer.includes('Express'))
      ) {
        affinityBoost = 0.24;
      } else if (
        customer.customerSegment === 'Premium Loyal' &&
        tmpl.offer.includes('Courtesy')
      ) {
        affinityBoost = 0.20;
      }

      const isDelivered = customer.marketingConsent && !customer.optOut && rng() < 0.94;
      const openRate =
        tmpl.channel === 'WhatsApp' ? 0.68 : tmpl.channel === 'SMS' ? 0.42 : 0.36;
      const isOpened = isDelivered && rng() < (archetype === 'high_risk' ? openRate * 0.72 : openRate);
      const isClicked = isOpened && rng() < 0.38 + affinityBoost;
      const isReplied = isOpened && rng() < 0.24 + affinityBoost * 0.8;
      const isBooked =
        (isClicked || isReplied) && rng() < 0.36 + affinityBoost;
      const isCompleted = isBooked && rng() < 0.78;

      const revAttrib = isCompleted
        ? Math.round(
            (segmentSpendBase[vehicle?.vehicleSegment || 'Mid']?.[0] || 8000) *
              (1.05 + rng() * 0.45)
          )
        : 0;

      totalSent += 1;
      if (isDelivered) delivered += 1;
      if (isOpened) opened += 1;
      if (isClicked) clicked += 1;
      if (isBooked) booked += 1;
      if (isCompleted) completed += 1;
      revenueRecovered += revAttrib;

      const respDoc = {
        responseId: `RSP-${padNum(respCounter, 6)}`,
        campaignId,
        customerId: customer.customerId,
        sentDate: sendDate,
        delivered: isDelivered,
        opened: isOpened,
        clicked: isClicked,
        replied: isReplied,
        appointmentBooked: isBooked,
        serviceCompleted: isCompleted,
        revenueAttributed: revAttrib,
        responseWindowDays: isBooked ? randInt(rng, 1, 14) : 0,
      };
      respCounter += 1;
      campaignResponses.push(respDoc);
      if (!responsesByCustomer.has(customer.customerId)) {
        responsesByCustomer.set(customer.customerId, []);
      }
      responsesByCustomer.get(customer.customerId).push(respDoc);
    }

    campaigns.push({
      campaignId,
      name: `${tmpl.name}${cycleSuffix}`,
      campaignType: tmpl.type || CAMPAIGN_TYPES[0],
      channel: tmpl.channel || CHANNEL_TYPES[0],
      offerType: tmpl.offer || OFFER_TYPES[0],
      sendDate,
      costPerContact: tmpl.cost,
      dealershipId,
      targetSegment,
      targetRiskBand,
      status,
      createdBy: 'manager@serviceguard.in',
      totalTargeted: targetCount,
      totalSent,
      delivered,
      opened,
      clicked,
      booked,
      completed,
      revenueRecovered,
      totalCost: totalSent * tmpl.cost,
    });
  }

  // 8. Fit and apply a supervised model to the explicitly synthetic demo cohort
  console.log('Training the demo logistic-regression model from synthetic labeled records...');
  const trainedModel = logisticRiskTrainer.train(
    { customers, vehicles, serviceOrders, appointments, campaignResponses, referenceDate: refDate },
    { dataSource: 'synthetic', createdBy: 'seed-script' }
  );
  const interventions = [];
  let intCounter = 1;
  let highCount = 0;
  let medCount = 0;
  let lowCount = 0;

  customers.forEach((customer, idx) => {
    const cid = customer.customerId;
    const vehicle = primaryVehicleByCustomer.get(cid) || null;
    const custOrders = ordersByCustomer.get(cid) || [];
    const custApts = appointmentsByCustomer.get(cid) || [];
    const custResps = responsesByCustomer.get(cid) || [];

    const riskResult = riskEngine.scoreCustomer(
      customer,
      vehicle,
      custOrders,
      custApts,
      custResps,
      refDate,
      trainedModel.modelArtifact
    );

    customer.riskScore = riskResult.score;
    customer.riskBand = riskResult.band;
    customer.topRiskDrivers = riskResult.topDrivers;
    customer.lastModelRunAt = refDate;

    if (riskResult.band === 'High') highCount += 1;
    else if (riskResult.band === 'Medium') medCount += 1;
    else lowCount += 1;

    const revResult = revenueEngine.calculateRevenueAtRisk(customer, vehicle, custOrders);
    customer.revenueAtRisk = revResult.revenueAtRisk;
    customer.forecastAnnualRevenue = revResult.forecastAnnual;

    const recResult = recommendationEngine.evaluateCustomer(
      customer,
      vehicle,
      custOrders,
      custApts,
      custResps,
      revResult
    );

    customer.upliftSegment = recResult.upliftSegment;
    customer.recommendedAction = recResult.topRecommendation?.interventionType || 'WhatsApp Reminder';

    if (customer.customerStatus !== 'Dormant') {
      customer.customerStatus =
        riskResult.band === 'High' || riskResult.band === 'Medium' ? 'At Risk' : 'Active';
    }

    // Create Interventions for all demo customers + Medium/High risk + holdout control samples
    const shouldCreateIntervention =
      idx < 3 || riskResult.band !== 'Low' || idx % 5 === 0;

    if (shouldCreateIntervention && recResult.topRecommendation) {
      const top = recResult.topRecommendation;
      const alternatives = recResult.rankedInterventions.slice(1, 4);
      const isControl = idx >= 3 && idx % 10 === 0;

      let decisionStatus = 'Recommended';
      let outcomeStatus = 'Pending';
      let sentDate = null;
      let appointmentBooked = false;
      let serviceCompleted = false;
      let revenueRecovered = 0;

      if (recResult.suppressed) {
        decisionStatus = 'Suppressed';
      } else if (idx < 3) {
        // Keep demo scenario customers ready in Pending Approval / Recommended for live demo
        decisionStatus = idx === 0 ? 'Pending Approval' : 'Recommended';
      } else if (idx % 3 === 0) {
        // Historical executed intervention to populate Recovery Analytics & Control vs Treatment
        decisionStatus = 'Sent';
        sentDate = daysAgo(randInt(rng, 5, 75), refDate);

        if (isControl) {
          const organicComplete = rng() < top.baselineRecoveryProbability * 0.78;
          appointmentBooked = organicComplete;
          serviceCompleted = organicComplete;
          outcomeStatus = organicComplete ? 'Completed' : 'No Response';
          revenueRecovered = organicComplete
            ? Math.round(top.expectedRecoverableRevenue * (0.8 + rng() * 0.25))
            : 0;
        } else {
          const successProb = Math.min(
            0.78,
            top.baselineRecoveryProbability + top.incrementalRecoveryProbability * 1.15
          );
          const bookedRoll = rng();
          if (bookedRoll < successProb) {
            appointmentBooked = true;
            if (rng() < 0.85) {
              serviceCompleted = true;
              outcomeStatus = 'Completed';
              revenueRecovered = Math.round(
                top.expectedRecoverableRevenue * (0.85 + rng() * 0.3)
              );
              customer.customerStatus = 'Recovered';
            } else {
              outcomeStatus = 'No-show';
            }
          } else if (rng() < 0.45) {
            outcomeStatus = 'Responded';
          } else {
            outcomeStatus = 'No Response';
          }
        }
      } else if (idx % 4 === 0) {
        decisionStatus = 'Approved';
      }

      interventions.push({
        interventionId: `INT-${padNum(intCounter, 6)}`,
        customerId: cid,
        vehicleId: vehicle?.vehicleId || 'VEH-UNKNOWN',
        dealershipId: customer.dealershipId,
        interventionType: top.interventionType,
        channel: top.channel,
        offerCost: top.offerCost,
        baselineRecoveryProbability: top.baselineRecoveryProbability,
        incrementalRecoveryProbability: top.incrementalRecoveryProbability,
        expectedRecoverableRevenue: top.expectedRecoverableRevenue,
        expectedValueAfterCost: top.expectedValueAfterCost,
        recommendedRank: top.recommendedRank,
        decisionStatus,
        recommendedReason: recResult.suppressed
          ? `Suppressed: ${recResult.suppressionReasons.join('; ')}`
          : top.recommendedReason,
        alternativeActions: alternatives,
        sentDate,
        outcomeStatus,
        appointmentBooked,
        serviceCompleted,
        revenueRecovered,
        controlAssignment: isControl ? 'Holdout Control' : 'Treatment',
        createdBy: 'recommendation-engine',
      });
      intCounter += 1;
    }
  });

  // Keep generated sample records out of production training cohorts.
  customers.forEach((customer) => {
    customer.dataOrigin = 'synthetic';
  });

  // Bulk insert all collections
  console.log('Writing generated records to MongoDB...');
  await insertInBatches(Customer, customers);
  await insertInBatches(Vehicle, vehicles);
  await insertInBatches(ServiceOrder, serviceOrders);
  await insertInBatches(Appointment, appointments);
  await insertInBatches(Campaign, campaigns);
  await insertInBatches(CampaignResponse, campaignResponses);
  await insertInBatches(Intervention, interventions);

  // 9. Persist the fitted model and its held-out evaluation results
  const modelRun = await ModelRun.create({
    ...trainedModel,
    riskDistribution: { low: lowCount, medium: medCount, high: highCount },
    dataQualityIssues: modelEvaluator.detectDataQualityIssues(
      customers,
      vehicles,
      serviceOrders,
      appointments
    ),
  });

  // 10. Seed initial AuditLog
  await AuditLog.create({
    logId: `LOG-SEED-0001`,
    actorId: 'system',
    actorRole: 'admin',
    action: 'DATABASE_SEEDED',
    entityType: 'System',
    entityId: size,
    afterState: {
      customers: customers.length,
      vehicles: vehicles.length,
      serviceOrders: serviceOrders.length,
      appointments: appointments.length,
      campaigns: campaigns.length,
      campaignResponses: campaignResponses.length,
      interventions: interventions.length,
      modelRunId: modelRun.runId,
    },
    reason: `Seeded ServiceGuard synthetic dataset (${size})`,
  });

  const elapsedSec = ((Date.now() - startTime) / 1000).toFixed(2);
  const summary = {
    skipped: false,
    size,
    elapsedSeconds: Number(elapsedSec),
    counts: {
      dealerships: DEALERSHIPS_DATA.length,
      users: users.length,
      customers: customers.length,
      vehicles: vehicles.length,
      serviceOrders: serviceOrders.length,
      appointments: appointments.length,
      campaigns: campaigns.length,
      campaignResponses: campaignResponses.length,
      interventions: interventions.length,
    },
    riskDistribution: {
      low: lowCount,
      medium: medCount,
      high: highCount,
    },
    modelRun: {
      runId: modelRun.runId,
      rocAuc: modelRun.rocAuc,
      f1Score: modelRun.f1Score,
      accuracy: modelRun.accuracy,
    },
  };

  console.log('Seed completed successfully in', `${elapsedSec}s`);
  console.log(JSON.stringify(summary, null, 2));

  if (closeConnection) {
    await mongoose.connection.close();
  }

  return summary;
};

if (require.main === module) {
  const { size, force } = parseCliArgs();
  seedDatabase({ size, force, closeConnection: true })
    .then(() => {
      process.exit(0);
    })
    .catch((err) => {
      console.error('Seed script failed:', err);
      process.exit(1);
    });
}

module.exports = {
  seedDatabase,
};
