const AI_DRAFT_DISCLAIMER =
  'AI-generated draft. Service manager approval required before outreach.';

const buildOfferDetails = (intervention) => {
  const type = intervention?.interventionType || 'WhatsApp Reminder';
  switch (type) {
    case 'Service Discount':
      return {
        headline: '15% Privilege Service Savings (up to ₹1,500 off)',
        shortOffer: '15% off periodic maintenance + complimentary 25-point inspection',
      };
    case 'Pickup & Delivery':
      return {
        headline: 'Complimentary Doorstep Pickup & Drop',
        shortOffer: 'free insured doorstep pickup & drop with live technician updates',
      };
    case 'Express Service Slot':
      return {
        headline: 'Guaranteed 90-Minute Express Bay',
        shortOffer: 'priority Express Bay slot with zero waiting time',
      };
    case 'Courtesy Vehicle':
      return {
        headline: 'Complimentary Courtesy Vehicle Access',
        shortOffer: 'a complimentary courtesy car while your vehicle is serviced',
      };
    case 'Advisor Personal Call':
      return {
        headline: 'Dedicated Senior Service Advisor Consultation',
        shortOffer: 'priority bay scheduling and a complimentary multipoint health check',
      };
    case 'Loyalty Bonus Points':
      return {
        headline: '1,200 Apex Rewards Bonus Points (Worth ₹600)',
        shortOffer: '1,200 bonus loyalty points redeemable immediately on your service bill',
      };
    case 'WhatsApp Reminder':
      return {
        headline: 'Quick 1-Tap WhatsApp Service Booking',
        shortOffer: 'instant slot confirmation and complimentary AC & battery check',
      };
    case 'Standard Reminder':
    default:
      return {
        headline: 'Scheduled Periodic Service Due Reminder',
        shortOffer: 'priority service booking and complimentary safety check',
      };
  }
};

const generateMessage = (
  customer,
  vehicle = null,
  intervention = {},
  dealership = null
) => {
  if (!customer || customer.marketingConsent === false || customer.optOut === true) {
    return null;
  }

  const fullName = `${customer.firstName || ''} ${customer.lastName || ''}`.trim() || 'Valued Customer';
  const firstName = customer.firstName || 'Valued Customer';
  const dealerName = dealership?.name || `Apex Motors ${customer.city || 'Service Center'}`;
  const city = dealership?.city || customer.city || 'your city';

  const vehicleName = vehicle
    ? `${vehicle.modelYear || ''} ${vehicle.make || ''} ${vehicle.model || ''}`.trim()
    : 'your vehicle';
  const mileageText = vehicle?.currentMileage
    ? `${Number(vehicle.currentMileage).toLocaleString('en-IN')} km`
    : 'its scheduled service interval';

  const interventionType = intervention?.interventionType || 'WhatsApp Reminder';
  const offer = buildOfferDetails(intervention);
  const serviceType =
    interventionType === 'Pickup & Delivery'
      ? 'Comprehensive Periodic Maintenance'
      : 'Scheduled Periodic Service & Safety Inspection';

  const whatsapp = [
    `Namaste ${firstName}! 👋`,
    `This is your service care team at *${dealerName}*. Your *${vehicleName}* (currently around ${mileageText}) is due for *${serviceType}*.`,
    ``,
    `As a valued customer, we have unlocked *${offer.headline}* — ${offer.shortOffer}.`,
    ``,
    `Reply *BOOK* to reserve your preferred slot this week or let us know a convenient time in ${city}.`,
    ``,
    `_${AI_DRAFT_DISCLAIMER}_`,
  ].join('\n');

  const sms = `${dealerName}: Hi ${firstName}, your ${vehicleName} is due for ${serviceType}. Enjoy ${offer.shortOffer}. Reply BOOK or call our service desk to confirm. [${AI_DRAFT_DISCLAIMER}]`;

  const emailSubject = `${firstName}, Priority Care for Your ${vehicleName} — ${offer.headline}`;
  const emailBody = [
    `Dear ${fullName},`,
    ``,
    `Keeping your ${vehicleName} performing safely and smoothly on ${city} roads is our top priority at ${dealerName}.`,
    ``,
    `Our service records indicate your vehicle has reached ${mileageText} and is ready for its ${serviceType}. To make your visit effortless, we are pleased to extend ${offer.headline} (${offer.shortOffer}).`,
    ``,
    `Why service now:`,
    `- Maintain optimal fuel efficiency and engine/brake reliability`,
    `- Genuine OEM parts with manufacturer warranty protection`,
    `- Transparent digital inspection report before any work begins`,
    ``,
    `Click or reply to confirm your appointment slot at ${dealerName}.`,
    ``,
    `Warm regards,`,
    `Service Care Team — ${dealerName}`,
    ``,
    `Note: ${AI_DRAFT_DISCLAIMER}`,
  ].join('\n');

  const advisorBrief = [
    `ADVISOR CALL BRIEF — ${fullName} (${customer.customerId})`,
    `Vehicle: ${vehicleName} | Current Odometer: ${mileageText} | Segment: ${customer.customerSegment}`,
    `Risk Score: ${Math.round((customer.riskScore || 0) * 100)}% (${customer.riskBand || 'Medium'}) | Est. Revenue at Risk: ₹${Number(customer.revenueAtRisk || 0).toLocaleString('en-IN')}`,
    `Recommended Action: ${interventionType} via ${intervention?.channel || customer.preferredChannel || 'WhatsApp'}`,
    `Offer to Present: ${offer.headline} (${offer.shortOffer})`,
    `Opening Script: "Good day ${firstName}, I am calling from ${dealerName} regarding your ${vehicleName}. We noticed your periodic checkup is due and wanted to offer ${offer.shortOffer} to make it convenient for you."`,
    `Compliance: ${AI_DRAFT_DISCLAIMER}`,
  ].join('\n');

  return {
    customerId: customer.customerId,
    interventionType,
    channel: intervention?.channel || customer.preferredChannel || 'WhatsApp',
    whatsapp,
    sms,
    email: {
      subject: emailSubject,
      body: emailBody,
    },
    advisorBrief,
    disclaimer: AI_DRAFT_DISCLAIMER,
  };
};

module.exports = {
  AI_DRAFT_DISCLAIMER,
  generateMessage,
};
