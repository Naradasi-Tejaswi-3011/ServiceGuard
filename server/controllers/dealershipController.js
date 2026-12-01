const mongoose = require('mongoose');
const Dealership = require('../models/Dealership');
const Customer = require('../models/Customer');
const ServiceOrder = require('../models/ServiceOrder');
const Appointment = require('../models/Appointment');
const Intervention = require('../models/Intervention');
const {
  canAccessDealership,
  getDealershipScopeFilter,
} = require('../utils/dealershipScope');

const findDealershipByIdentifier = async (identifier) => {
  let dealership = await Dealership.findOne({ dealershipId: identifier });
  if (!dealership && mongoose.Types.ObjectId.isValid(identifier)) {
    dealership = await Dealership.findById(identifier);
  }
  return dealership;
};

const getDealerships = async (req, res, next) => {
  try {
    const filter = getDealershipScopeFilter(req.user);
    const [dealerships, customerStats, recoveryStats] = await Promise.all([
      Dealership.find(filter).sort({ dealershipId: 1 }).lean(),
      Customer.aggregate([
        { $match: filter },
        {
          $group: {
            _id: '$dealershipId',
            customerCount: { $sum: 1 },
            highRiskCount: {
              $sum: { $cond: [{ $eq: ['$riskBand', 'High'] }, 1, 0] },
            },
            revenueAtRisk: { $sum: '$revenueAtRisk' },
            avgRiskScore: { $avg: '$riskScore' },
          },
        },
      ]),
      Intervention.aggregate([
        { $match: { ...filter, decisionStatus: 'Sent' } },
        {
          $group: {
            _id: '$dealershipId',
            revenueRecovered: { $sum: '$revenueRecovered' },
            completedInterventions: {
              $sum: { $cond: ['$serviceCompleted', 1, 0] },
            },
          },
        },
      ]),
    ]);

    const custMap = new Map(customerStats.map((c) => [c._id, c]));
    const recMap = new Map(recoveryStats.map((r) => [r._id, r]));

    const enriched = dealerships.map((d) => {
      const c = custMap.get(d.dealershipId) || {};
      const r = recMap.get(d.dealershipId) || {};
      return {
        ...d,
        metrics: {
          customerCount: c.customerCount || 0,
          highRiskCount: c.highRiskCount || 0,
          revenueAtRisk: Math.round(c.revenueAtRisk || 0),
          avgRiskScore: Number((c.avgRiskScore || 0).toFixed(4)),
          revenueRecovered: Math.round(r.revenueRecovered || 0),
          completedInterventions: r.completedInterventions || 0,
        },
      };
    });

    return res.status(200).json({
      success: true,
      data: enriched,
    });
  } catch (err) {
    return next(err);
  }
};

const getDealership = async (req, res, next) => {
  try {
    const dealership = await findDealershipByIdentifier(req.params.id);
    if (!dealership) {
      return res.status(404).json({
        success: false,
        message: 'Dealership not found.',
      });
    }
    if (!canAccessDealership(req.user, dealership.dealershipId)) {
      return res.status(403).json({
        success: false,
        message: 'Access denied for this dealership.',
      });
    }

    return res.status(200).json({
      success: true,
      data: dealership,
    });
  } catch (err) {
    return next(err);
  }
};

const getDealershipPerformance = async (req, res, next) => {
  try {
    const dealership = await findDealershipByIdentifier(req.params.id);
    if (!dealership) {
      return res.status(404).json({
        success: false,
        message: 'Dealership not found.',
      });
    }
    if (!canAccessDealership(req.user, dealership.dealershipId)) {
      return res.status(403).json({
        success: false,
        message: 'Access denied for this dealership.',
      });
    }

    const dId = dealership.dealershipId;
    const [riskBreakdown, segmentBreakdown, serviceSummary, monthlyTrend, appointmentStats, interventionStats] =
      await Promise.all([
        Customer.aggregate([
          { $match: { dealershipId: dId } },
          {
            $group: {
              _id: '$riskBand',
              count: { $sum: 1 },
              revenueAtRisk: { $sum: '$revenueAtRisk' },
            },
          },
        ]),
        Customer.aggregate([
          { $match: { dealershipId: dId } },
          {
            $group: {
              _id: '$customerSegment',
              count: { $sum: 1 },
              avgRiskScore: { $avg: '$riskScore' },
              revenueAtRisk: { $sum: '$revenueAtRisk' },
            },
          },
        ]),
        ServiceOrder.aggregate([
          { $match: { dealershipId: dId } },
          {
            $group: {
              _id: null,
              totalOrders: { $sum: 1 },
              totalRevenue: { $sum: '$totalRevenue' },
              avgOrderValue: { $avg: '$totalRevenue' },
              avgCsat: { $avg: '$customerSatisfactionScore' },
            },
          },
        ]),
        ServiceOrder.aggregate([
          { $match: { dealershipId: dId } },
          {
            $group: {
              _id: {
                year: { $year: '$serviceDate' },
                month: { $month: '$serviceDate' },
              },
              orders: { $sum: 1 },
              revenue: { $sum: '$totalRevenue' },
            },
          },
          { $sort: { '_id.year': 1, '_id.month': 1 } },
        ]),
        Appointment.aggregate([
          { $match: { dealershipId: dId } },
          {
            $group: {
              _id: '$appointmentStatus',
              count: { $sum: 1 },
            },
          },
        ]),
        Intervention.aggregate([
          { $match: { dealershipId: dId, decisionStatus: 'Sent' } },
          {
            $group: {
              _id: null,
              sent: { $sum: 1 },
              booked: { $sum: { $cond: ['$appointmentBooked', 1, 0] } },
              completed: { $sum: { $cond: ['$serviceCompleted', 1, 0] } },
              revenueRecovered: { $sum: '$revenueRecovered' },
              offerCost: { $sum: '$offerCost' },
            },
          },
        ]),
      ]);

    const svc = serviceSummary[0] || {
      totalOrders: 0,
      totalRevenue: 0,
      avgOrderValue: 0,
      avgCsat: 0,
    };
    const intv = interventionStats[0] || {
      sent: 0,
      booked: 0,
      completed: 0,
      revenueRecovered: 0,
      offerCost: 0,
    };

    const totalApts = appointmentStats.reduce((s, a) => s + a.count, 0) || 1;
    const noShows = appointmentStats.find((a) => a._id === 'No-show')?.count || 0;

    return res.status(200).json({
      success: true,
      data: {
        dealership,
        riskBreakdown,
        segmentBreakdown: segmentBreakdown.map((s) => ({
          segment: s._id,
          count: s.count,
          avgRiskScore: Number((s.avgRiskScore || 0).toFixed(4)),
          revenueAtRisk: Math.round(s.revenueAtRisk || 0),
        })),
        serviceMetrics: {
          totalOrders: svc.totalOrders,
          totalRevenue: Math.round(svc.totalRevenue),
          avgOrderValue: Math.round(svc.avgOrderValue),
          avgCsat: Number((svc.avgCsat || 0).toFixed(2)),
        },
        appointmentMetrics: {
          breakdown: appointmentStats,
          noShowRate: Number(((noShows / totalApts) * 100).toFixed(2)),
        },
        recoveryMetrics: {
          sent: intv.sent,
          booked: intv.booked,
          completed: intv.completed,
          recoveryRate:
            intv.sent > 0 ? Number(((intv.completed / intv.sent) * 100).toFixed(1)) : 0,
          revenueRecovered: Math.round(intv.revenueRecovered),
          offerCost: Math.round(intv.offerCost),
        },
        monthlyTrend: monthlyTrend.slice(-12).map((m) => ({
          period: `${m._id.year}-${String(m._id.month).padStart(2, '0')}`,
          orders: m.orders,
          revenue: Math.round(m.revenue),
        })),
      },
    });
  } catch (err) {
    return next(err);
  }
};

module.exports = {
  getDealerships,
  getDealership,
  getDealershipPerformance,
};
