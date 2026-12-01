const Intervention = require('../models/Intervention');
const Campaign = require('../models/Campaign');
const Dealership = require('../models/Dealership');
const Customer = require('../models/Customer');
const {
  getDealershipScopeFilter,
  isDealershipScopedRole,
} = require('../utils/dealershipScope');

const getSummary = async (req, res, next) => {
  try {
    const filter = getDealershipScopeFilter(req.user, req.query.dealershipId);

    const [statusAgg, sentAgg, monthlyTrendAgg] = await Promise.all([
      Intervention.aggregate([
        { $match: filter },
        {
          $group: {
            _id: '$decisionStatus',
            count: { $sum: 1 },
            expectedValue: { $sum: '$expectedValueAfterCost' },
          },
        },
      ]),
      Intervention.aggregate([
        {
          $match: {
            ...filter,
            decisionStatus: 'Sent',
            controlAssignment: { $ne: 'Holdout Control' },
          },
        },
        {
          $group: {
            _id: null,
            sent: { $sum: 1 },
            responded: {
              $sum: {
                $cond: [
                  {
                    $in: [
                      '$outcomeStatus',
                      ['Responded', 'Booked', 'Completed', 'No-show'],
                    ],
                  },
                  1,
                  0,
                ],
              },
            },
            booked: { $sum: { $cond: ['$appointmentBooked', 1, 0] } },
            completed: { $sum: { $cond: ['$serviceCompleted', 1, 0] } },
            noShow: {
              $sum: { $cond: [{ $eq: ['$outcomeStatus', 'No-show'] }, 1, 0] },
            },
            revenueRecovered: { $sum: '$revenueRecovered' },
            offerCost: {
              $sum: {
                $cond: [
                  { $eq: ['$controlAssignment', 'Treatment'] },
                  '$offerCost',
                  0,
                ],
              },
            },
          },
        },
      ]),
      Intervention.aggregate([
        {
          $match: {
            ...filter,
            decisionStatus: 'Sent',
            controlAssignment: { $ne: 'Holdout Control' },
            sentDate: { $type: 'date' },
          },
        },
        {
          $group: {
            _id: {
              year: { $year: '$sentDate' },
              month: { $month: '$sentDate' },
            },
            bookings: { $sum: { $cond: ['$appointmentBooked', 1, 0] } },
            revenueRecovered: { $sum: '$revenueRecovered' },
          },
        },
        { $sort: { '_id.year': 1, '_id.month': 1 } },
      ]),
    ]);

    const byStatus = {};
    let totalInterventions = 0;
    statusAgg.forEach((s) => {
      byStatus[s._id] = {
        count: s.count,
        expectedValue: Math.round(s.expectedValue || 0),
      };
      totalInterventions += s.count;
    });

    const s = sentAgg[0] || {
      sent: 0,
      responded: 0,
      booked: 0,
      completed: 0,
      noShow: 0,
      revenueRecovered: 0,
      offerCost: 0,
    };

    const netRecoveryValue = Math.round(s.revenueRecovered - s.offerCost);
    const roiPercentage =
      s.offerCost > 0
        ? Number((((s.revenueRecovered - s.offerCost) / s.offerCost) * 100).toFixed(1))
        : 0;

    return res.status(200).json({
      success: true,
      data: {
        totalInterventions,
        byStatus,
        sent: s.sent,
        responded: s.responded,
        booked: s.booked,
        completed: s.completed,
        noShow: s.noShow,
        responseRate: s.sent > 0 ? Number(((s.responded / s.sent) * 100).toFixed(1)) : 0,
        bookingRate: s.sent > 0 ? Number(((s.booked / s.sent) * 100).toFixed(1)) : 0,
        completionRate: s.sent > 0 ? Number(((s.completed / s.sent) * 100).toFixed(1)) : 0,
        totalRevenueRecovered: Math.round(s.revenueRecovered),
        totalOfferCost: Math.round(s.offerCost),
        netRecoveryValue,
        roiPercentage,
        monthlyTrend: monthlyTrendAgg.map((item) => ({
          month: `${item._id.year}-${String(item._id.month).padStart(2, '0')}`,
          bookings: item.bookings,
          revenueRecovered: Math.round(item.revenueRecovered || 0),
        })),
      },
    });
  } catch (err) {
    return next(err);
  }
};

const getCampaigns = async (req, res, next) => {
  try {
    const filter = getDealershipScopeFilter(req.user, req.query.dealershipId);
    const campaignMatch = isDealershipScopedRole(req.user)
      ? filter
      : filter.dealershipId
        ? { dealershipId: { $in: [filter.dealershipId, 'ALL'] } }
        : {};

    const campaigns = await Campaign.find(campaignMatch)
      .sort({ revenueRecovered: -1, sendDate: -1 })
      .lean();

    const data = campaigns.map((c) => {
      const net = (c.revenueRecovered || 0) - (c.totalCost || 0);
      const roi =
        c.totalCost > 0
          ? Number(((net / c.totalCost) * 100).toFixed(1))
          : 0;
      const conversionRate =
        c.totalSent > 0
          ? Number((((c.completed || 0) / c.totalSent) * 100).toFixed(1))
          : 0;

      return {
        ...c,
        netRecoveryValue: Math.round(net),
        roiPercentage: roi,
        conversionRate,
      };
    });

    return res.status(200).json({
      success: true,
      data,
    });
  } catch (err) {
    return next(err);
  }
};

const getInterventions = async (req, res, next) => {
  try {
    const filter = getDealershipScopeFilter(req.user, req.query.dealershipId);

    const [byType, byChannel] = await Promise.all([
      Intervention.aggregate([
        { $match: filter },
        {
          $group: {
            _id: '$interventionType',
            recommended: { $sum: 1 },
            sent: {
              $sum: { $cond: [{ $eq: ['$decisionStatus', 'Sent'] }, 1, 0] },
            },
            booked: { $sum: { $cond: ['$appointmentBooked', 1, 0] } },
            completed: { $sum: { $cond: ['$serviceCompleted', 1, 0] } },
            revenueRecovered: { $sum: '$revenueRecovered' },
            offerCost: {
              $sum: {
                $cond: [{ $eq: ['$decisionStatus', 'Sent'] }, '$offerCost', 0],
              },
            },
            avgExpectedValue: { $avg: '$expectedValueAfterCost' },
          },
        },
        { $sort: { revenueRecovered: -1 } },
      ]),
      Intervention.aggregate([
        { $match: { ...filter, decisionStatus: 'Sent' } },
        {
          $group: {
            _id: '$channel',
            sent: { $sum: 1 },
            booked: { $sum: { $cond: ['$appointmentBooked', 1, 0] } },
            completed: { $sum: { $cond: ['$serviceCompleted', 1, 0] } },
            revenueRecovered: { $sum: '$revenueRecovered' },
            offerCost: { $sum: '$offerCost' },
          },
        },
        { $sort: { revenueRecovered: -1 } },
      ]),
    ]);

    return res.status(200).json({
      success: true,
      data: {
        byInterventionType: byType.map((item) => {
          const net = (item.revenueRecovered || 0) - (item.offerCost || 0);
          return {
            interventionType: item._id,
            recommended: item.recommended,
            sent: item.sent,
            booked: item.booked,
            completed: item.completed,
            conversionRate:
              item.sent > 0 ? Number(((item.completed / item.sent) * 100).toFixed(1)) : 0,
            revenueRecovered: Math.round(item.revenueRecovered || 0),
            offerCost: Math.round(item.offerCost || 0),
            netValue: Math.round(net),
            roiPercentage:
              item.offerCost > 0
                ? Number(((net / item.offerCost) * 100).toFixed(1))
                : 0,
            avgExpectedValue: Math.round(item.avgExpectedValue || 0),
          };
        }),
        byChannel: byChannel.map((ch) => ({
          channel: ch._id,
          sent: ch.sent,
          booked: ch.booked,
          completed: ch.completed,
          bookingRate: ch.sent > 0 ? Number(((ch.booked / ch.sent) * 100).toFixed(1)) : 0,
          completionRate:
            ch.sent > 0 ? Number(((ch.completed / ch.sent) * 100).toFixed(1)) : 0,
          revenueRecovered: Math.round(ch.revenueRecovered || 0),
          offerCost: Math.round(ch.offerCost || 0),
        })),
      },
    });
  } catch (err) {
    return next(err);
  }
};

const getStorePerformance = async (req, res, next) => {
  try {
    const filter = getDealershipScopeFilter(req.user, req.query.dealershipId);
    const [dealerships, customerAgg, interventionAgg] = await Promise.all([
      Dealership.find(filter).lean(),
      Customer.aggregate([
        { $match: filter },
        {
          $group: {
            _id: '$dealershipId',
            totalCustomers: { $sum: 1 },
            highRiskCustomers: {
              $sum: { $cond: [{ $eq: ['$riskBand', 'High'] }, 1, 0] },
            },
            revenueAtRisk: { $sum: '$revenueAtRisk' },
            recoveredCustomers: {
              $sum: { $cond: [{ $eq: ['$customerStatus', 'Recovered'] }, 1, 0] },
            },
          },
        },
      ]),
      Intervention.aggregate([
        {
          $match: {
            ...filter,
            decisionStatus: 'Sent',
            controlAssignment: { $ne: 'Holdout Control' },
          },
        },
        {
          $group: {
            _id: '$dealershipId',
            sent: { $sum: 1 },
            responded: {
              $sum: {
                $cond: [
                  {
                    $in: [
                      '$outcomeStatus',
                      ['Responded', 'Booked', 'Completed', 'No-show'],
                    ],
                  },
                  1,
                  0,
                ],
              },
            },
            booked: { $sum: { $cond: ['$appointmentBooked', 1, 0] } },
            completed: { $sum: { $cond: ['$serviceCompleted', 1, 0] } },
            revenueRecovered: { $sum: '$revenueRecovered' },
            offerCost: { $sum: '$offerCost' },
          },
        },
      ]),
    ]);

    const custMap = new Map(customerAgg.map((c) => [c._id, c]));
    const intMap = new Map(interventionAgg.map((i) => [i._id, i]));

    const data = dealerships.map((d) => {
      const c = custMap.get(d.dealershipId) || {};
      const iv = intMap.get(d.dealershipId) || {};
      const sent = iv.sent || 0;
      const completed = iv.completed || 0;
      const recovered = Math.round(iv.revenueRecovered || 0);
      const cost = Math.round(iv.offerCost || 0);

      return {
        dealershipId: d.dealershipId,
        name: d.name,
        city: d.city,
        state: d.state,
        storeSize: d.storeSize,
        serviceCapacity: d.serviceCapacity,
        totalCustomers: c.totalCustomers || 0,
        highRiskCustomers: c.highRiskCustomers || 0,
        revenueAtRisk: Math.round(c.revenueAtRisk || 0),
        recoveredCustomers: c.recoveredCustomers || 0,
        interventionsSent: sent,
        contacted: sent,
        responseRate:
          sent > 0 ? Number((((iv.responded || 0) / sent) * 100).toFixed(1)) : 0,
        bookingRate: sent > 0 ? Number((((iv.booked || 0) / sent) * 100).toFixed(1)) : 0,
        appointmentsBooked: iv.booked || 0,
        servicesCompleted: completed,
        recoveryRate: sent > 0 ? Number(((completed / sent) * 100).toFixed(1)) : 0,
        revenueRecovered: recovered,
        offerCost: cost,
        roi: cost > 0 ? Number((recovered / cost).toFixed(1)) : 0,
        netRecovery: recovered - cost,
      };
    });

    return res.status(200).json({
      success: true,
      data,
    });
  } catch (err) {
    return next(err);
  }
};

const getControlVsTreatment = async (req, res, next) => {
  try {
    const filter = getDealershipScopeFilter(req.user, req.query.dealershipId);

    const groups = await Intervention.aggregate([
      { $match: { ...filter, decisionStatus: 'Sent' } },
      {
        $group: {
          _id: '$controlAssignment',
          count: { $sum: 1 },
          booked: { $sum: { $cond: ['$appointmentBooked', 1, 0] } },
          completed: { $sum: { $cond: ['$serviceCompleted', 1, 0] } },
          totalRevenueRecovered: { $sum: '$revenueRecovered' },
          totalOfferCost: { $sum: '$offerCost' },
          avgBaselineProb: { $avg: '$baselineRecoveryProbability' },
        },
      },
    ]);

    const formatGroup = (groupName) => {
      const g = groups.find((item) => item._id === groupName) || {
        count: 0,
        booked: 0,
        completed: 0,
        totalRevenueRecovered: 0,
        totalOfferCost: 0,
        avgBaselineProb: 0,
      };
      const count = g.count || 0;
      return {
        group: groupName,
        count,
        booked: g.booked || 0,
        completed: g.completed || 0,
        bookingRate: count > 0 ? Number(((g.booked / count) * 100).toFixed(2)) : 0,
        completionRate: count > 0 ? Number(((g.completed / count) * 100).toFixed(2)) : 0,
        totalRevenueRecovered: Math.round(g.totalRevenueRecovered || 0),
        avgRevenuePerCustomer:
          count > 0 ? Math.round((g.totalRevenueRecovered || 0) / count) : 0,
        totalOfferCost:
          groupName === 'Holdout Control' ? 0 : Math.round(g.totalOfferCost || 0),
      };
    };

    const treatment = formatGroup('Treatment');
    const control = formatGroup('Holdout Control');

    const incrementalLiftPct = Number(
      (treatment.completionRate - control.completionRate).toFixed(2)
    );
    const relativeLiftPct =
      control.completionRate > 0
        ? Number(
            (
              ((treatment.completionRate - control.completionRate) /
                control.completionRate) *
              100
            ).toFixed(1)
          )
        : 0;
    const incrementalRevenuePerCustomer =
      treatment.avgRevenuePerCustomer - control.avgRevenuePerCustomer;
    const estimatedIncrementalTotalRevenue = Math.max(
      0,
      incrementalRevenuePerCustomer * treatment.count
    );

    return res.status(200).json({
      success: true,
      data: {
        treatment,
        holdoutControl: control,
        uplift: {
          incrementalLiftPercentagePoints: incrementalLiftPct,
          relativeLiftPercentage: relativeLiftPct,
          incrementalRevenuePerCustomer,
          estimatedIncrementalTotalRevenue: Math.round(estimatedIncrementalTotalRevenue),
          netIncrementalValue: Math.round(
            estimatedIncrementalTotalRevenue - treatment.totalOfferCost
          ),
        },
      },
    });
  } catch (err) {
    return next(err);
  }
};

module.exports = {
  getSummary,
  getCampaigns,
  getInterventions,
  getStorePerformance,
  getControlVsTreatment,
};
