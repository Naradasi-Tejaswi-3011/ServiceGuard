const Customer = require('../models/Customer');
const Vehicle = require('../models/Vehicle');
const ServiceOrder = require('../models/ServiceOrder');
const Appointment = require('../models/Appointment');
const Campaign = require('../models/Campaign');
const Intervention = require('../models/Intervention');
const Dealership = require('../models/Dealership');
const ModelRun = require('../models/ModelRun');
const User = require('../models/User');
const { ROLES } = require('../config/constants');
const {
  getDealershipScopeFilter,
  isDealershipScopedRole,
} = require('../utils/dealershipScope');

const computeOverviewMetrics = async (dealershipFilter = {}, user) => {
  const [
    totalCustomers,
    totalVehicles,
    riskStats,
    segmentStats,
    upliftStats,
    interventionStats,
    activeCampaigns,
    pendingApprovals,
    dealerships,
    dealershipAgg,
  ] = await Promise.all([
    Customer.countDocuments(dealershipFilter),
    dealershipFilter.dealershipId
      ? Customer.find(dealershipFilter)
          .distinct('customerId')
          .then((ids) => Vehicle.countDocuments({ customerId: { $in: ids } }))
      : Vehicle.countDocuments(),
    Customer.aggregate([
      { $match: dealershipFilter },
      {
        $group: {
          _id: '$riskBand',
          count: { $sum: 1 },
          revenueAtRisk: { $sum: '$revenueAtRisk' },
          forecastAnnual: { $sum: '$forecastAnnualRevenue' },
          avgRiskScore: { $avg: '$riskScore' },
          lifetimeValue: { $sum: '$lifetimeValue' },
        },
      },
    ]),
    Customer.aggregate([
      { $match: dealershipFilter },
      {
        $group: {
          _id: '$customerSegment',
          count: { $sum: 1 },
          avgRiskScore: { $avg: '$riskScore' },
          revenueAtRisk: { $sum: '$revenueAtRisk' },
          highRiskCount: {
            $sum: { $cond: [{ $eq: ['$riskBand', 'High'] }, 1, 0] },
          },
        },
      },
      { $sort: { revenueAtRisk: -1 } },
    ]),
    Customer.aggregate([
      { $match: dealershipFilter },
      {
        $group: {
          _id: '$upliftSegment',
          count: { $sum: 1 },
          revenueAtRisk: { $sum: '$revenueAtRisk' },
        },
      },
    ]),
    Intervention.aggregate([
      { $match: dealershipFilter },
      {
        $group: {
          _id: null,
          totalInterventions: { $sum: 1 },
          sentCount: {
            $sum: { $cond: [{ $eq: ['$decisionStatus', 'Sent'] }, 1, 0] },
          },
          bookedCount: {
            $sum: { $cond: ['$appointmentBooked', 1, 0] },
          },
          completedCount: {
            $sum: { $cond: ['$serviceCompleted', 1, 0] },
          },
          totalRecoveredRevenue: { $sum: '$revenueRecovered' },
          totalOfferCost: {
            $sum: {
              $cond: [{ $eq: ['$decisionStatus', 'Sent'] }, '$offerCost', 0],
            },
          },
        },
      },
    ]),
    Campaign.countDocuments({
      ...(dealershipFilter.dealershipId
        ? {
            dealershipId: isDealershipScopedRole(user)
              ? dealershipFilter.dealershipId
              : { $in: [dealershipFilter.dealershipId, 'ALL'] },
          }
        : {}),
      status: { $in: ['Active', 'Scheduled'] },
    }),
    Intervention.countDocuments({
      ...dealershipFilter,
      decisionStatus: { $in: ['Recommended', 'Pending Approval'] },
    }),
    Dealership.find(dealershipFilter).lean(),
    Customer.aggregate([
      { $match: dealershipFilter },
      {
        $group: {
          _id: '$dealershipId',
          customers: { $sum: 1 },
          highRisk: { $sum: { $cond: [{ $eq: ['$riskBand', 'High'] }, 1, 0] } },
          mediumRisk: { $sum: { $cond: [{ $eq: ['$riskBand', 'Medium'] }, 1, 0] } },
          lowRisk: { $sum: { $cond: [{ $eq: ['$riskBand', 'Low'] }, 1, 0] } },
          revenueAtRisk: { $sum: '$revenueAtRisk' },
          avgRiskScore: { $avg: '$riskScore' },
        },
      },
    ]),
  ]);

  const riskMap = { Low: 0, Medium: 0, High: 0 };
  let totalRevenueAtRisk = 0;
  let totalForecastAnnualRevenue = 0;
  let totalLifetimeValue = 0;
  let weightedRiskSum = 0;

  riskStats.forEach((r) => {
    if (r._id && Object.prototype.hasOwnProperty.call(riskMap, r._id)) {
      riskMap[r._id] = r.count;
    }
    totalRevenueAtRisk += r.revenueAtRisk || 0;
    totalForecastAnnualRevenue += r.forecastAnnual || 0;
    totalLifetimeValue += r.lifetimeValue || 0;
    weightedRiskSum += (r.avgRiskScore || 0) * (r.count || 0);
  });

  const avgRiskScore =
    totalCustomers > 0 ? Number((weightedRiskSum / totalCustomers).toFixed(4)) : 0;

  const intSummary = interventionStats[0] || {
    totalInterventions: 0,
    sentCount: 0,
    bookedCount: 0,
    completedCount: 0,
    totalRecoveredRevenue: 0,
    totalOfferCost: 0,
  };

  const recoveryRate =
    intSummary.sentCount > 0
      ? Number(((intSummary.completedCount / intSummary.sentCount) * 100).toFixed(2))
      : 0;

  const retainedCount = riskMap.Low + riskMap.Medium;
  const retentionRate =
    totalCustomers > 0
      ? Number(((retainedCount / totalCustomers) * 100).toFixed(2))
      : 0;

  const dealerMap = new Map(dealerships.map((d) => [d.dealershipId, d]));
  const dealershipBreakdown = dealershipAgg.map((d) => {
    const info = dealerMap.get(d._id) || {};
    return {
      dealershipId: d._id,
      name: info.name || d._id,
      city: info.city || '',
      customers: d.customers,
      highRisk: d.highRisk,
      mediumRisk: d.mediumRisk,
      lowRisk: d.lowRisk,
      revenueAtRisk: Math.round(d.revenueAtRisk || 0),
      avgRiskScore: Number((d.avgRiskScore || 0).toFixed(4)),
    };
  });

  return {
    totalCustomers,
    totalVehicles,
    dealershipCount: dealerships.length,
    atRiskCustomers: riskMap.High + riskMap.Medium,
    highRiskCount: riskMap.High,
    mediumRiskCount: riskMap.Medium,
    lowRiskCount: riskMap.Low,
    riskDistribution: riskMap,
    totalRevenueAtRisk: Math.round(totalRevenueAtRisk),
    totalForecastAnnualRevenue: Math.round(totalForecastAnnualRevenue),
    totalLifetimeValue: Math.round(totalLifetimeValue),
    totalRecoveredRevenue: Math.round(intSummary.totalRecoveredRevenue || 0),
    totalOfferCost: Math.round(intSummary.totalOfferCost || 0),
    netRecoveryValue: Math.round(
      (intSummary.totalRecoveredRevenue || 0) - (intSummary.totalOfferCost || 0)
    ),
    avgRiskScore,
    recoveryRate,
    retentionRate,
    activeCampaigns,
    pendingApprovals,
    sentInterventions: intSummary.sentCount,
    completedInterventions: intSummary.completedCount,
    segmentBreakdown: segmentStats.map((s) => ({
      segment: s._id,
      count: s.count,
      highRiskCount: s.highRiskCount,
      avgRiskScore: Number((s.avgRiskScore || 0).toFixed(4)),
      revenueAtRisk: Math.round(s.revenueAtRisk || 0),
    })),
    upliftBreakdown: upliftStats.map((u) => ({
      upliftSegment: u._id || 'Persuadable',
      count: u.count,
      revenueAtRisk: Math.round(u.revenueAtRisk || 0),
    })),
    dealershipBreakdown,
  };
};

const getOverview = async (req, res, next) => {
  try {
    const filter = getDealershipScopeFilter(req.user, req.query.dealershipId);
    const overview = await computeOverviewMetrics(filter, req.user);
    const userCount =
      req.user?.role === ROLES.ADMIN ? await User.countDocuments() : undefined;
    return res.status(200).json({
      success: true,
      data: {
        ...overview,
        ...(userCount !== undefined ? { userCount } : {}),
      },
    });
  } catch (err) {
    return next(err);
  }
};

const getRetention = async (req, res, next) => {
  try {
    const filter = getDealershipScopeFilter(req.user, req.query.dealershipId);

    const [monthlyServices, appointmentBreakdown, segmentRetention, statusCounts] =
      await Promise.all([
        ServiceOrder.aggregate([
          { $match: filter },
          {
            $group: {
              _id: {
                year: { $year: '$serviceDate' },
                month: { $month: '$serviceDate' },
              },
              serviceOrders: { $sum: 1 },
              uniqueCustomers: { $addToSet: '$customerId' },
              avgCsat: { $avg: '$customerSatisfactionScore' },
              declinedCount: {
                $sum: { $cond: ['$recommendedWorkDeclined', 1, 0] },
              },
            },
          },
          { $sort: { '_id.year': 1, '_id.month': 1 } },
        ]),
        Appointment.aggregate([
          { $match: filter },
          {
            $group: {
              _id: '$appointmentStatus',
              count: { $sum: 1 },
            },
          },
        ]),
        Customer.aggregate([
          { $match: filter },
          {
            $group: {
              _id: '$customerSegment',
              total: { $sum: 1 },
              activeOrRecovered: {
                $sum: {
                  $cond: [
                    { $in: ['$customerStatus', ['Active', 'Recovered']] },
                    1,
                    0,
                  ],
                },
              },
              atRiskOrDormant: {
                $sum: {
                  $cond: [
                    { $in: ['$customerStatus', ['At Risk', 'Dormant', 'Churned']] },
                    1,
                    0,
                  ],
                },
              },
              avgRiskScore: { $avg: '$riskScore' },
            },
          },
          { $sort: { avgRiskScore: -1 } },
        ]),
        Customer.aggregate([
          { $match: filter },
          {
            $group: {
              _id: '$customerStatus',
              count: { $sum: 1 },
            },
          },
        ]),
      ]);

    const monthlyTrend = monthlyServices.slice(-18).map((m) => ({
      period: `${m._id.year}-${String(m._id.month).padStart(2, '0')}`,
      serviceOrders: m.serviceOrders,
      activeCustomers: m.uniqueCustomers.length,
      avgCsat: Number((m.avgCsat || 0).toFixed(2)),
      declinedWorkRate:
        m.serviceOrders > 0
          ? Number(((m.declinedCount / m.serviceOrders) * 100).toFixed(1))
          : 0,
    }));

    const totalApts = appointmentBreakdown.reduce((s, a) => s + a.count, 0) || 1;
    const noShowCount =
      appointmentBreakdown.find((a) => a._id === 'No-show')?.count || 0;
    const completedAptCount =
      appointmentBreakdown.find((a) => a._id === 'Completed')?.count || 0;

    return res.status(200).json({
      success: true,
      data: {
        monthlyTrend,
        appointmentBreakdown: appointmentBreakdown.map((a) => ({
          status: a._id,
          count: a.count,
          percentage: Number(((a.count / totalApts) * 100).toFixed(1)),
        })),
        noShowRate: Number(((noShowCount / totalApts) * 100).toFixed(2)),
        appointmentCompletionRate: Number(
          ((completedAptCount / totalApts) * 100).toFixed(2)
        ),
        segmentRetention: segmentRetention.map((s) => ({
          segment: s._id,
          total: s.total,
          retentionRate:
            s.total > 0
              ? Number(((s.activeOrRecovered / s.total) * 100).toFixed(1))
              : 0,
          atRiskCount: s.atRiskOrDormant,
          avgRiskScore: Number((s.avgRiskScore || 0).toFixed(4)),
        })),
        statusDistribution: statusCounts.map((s) => ({
          status: s._id,
          count: s.count,
        })),
      },
    });
  } catch (err) {
    return next(err);
  }
};

const getRevenue = async (req, res, next) => {
  try {
    const filter = getDealershipScopeFilter(req.user, req.query.dealershipId);

    const [monthlyRevenue, vehicleSegmentRevenue, dealershipRevenue, totals] =
      await Promise.all([
        ServiceOrder.aggregate([
          { $match: filter },
          {
            $group: {
              _id: {
                year: { $year: '$serviceDate' },
                month: { $month: '$serviceDate' },
              },
              laborRevenue: { $sum: '$laborRevenue' },
              partsRevenue: { $sum: '$partsRevenue' },
              totalRevenue: { $sum: '$totalRevenue' },
              orders: { $sum: 1 },
            },
          },
          { $sort: { '_id.year': 1, '_id.month': 1 } },
        ]),
        Vehicle.aggregate([
          {
            $lookup: {
              from: 'customers',
              localField: 'customerId',
              foreignField: 'customerId',
              as: 'customer',
            },
          },
          { $unwind: '$customer' },
          ...(filter.dealershipId
            ? [{ $match: { 'customer.dealershipId': filter.dealershipId } }]
            : []),
          {
            $group: {
              _id: '$vehicleSegment',
              vehicles: { $sum: 1 },
              revenueAtRisk: { $sum: '$customer.revenueAtRisk' },
              forecastAnnual: { $sum: '$customer.forecastAnnualRevenue' },
            },
          },
        ]),
        Customer.aggregate([
          { $match: filter },
          {
            $group: {
              _id: '$dealershipId',
              revenueAtRisk: { $sum: '$revenueAtRisk' },
              forecastAnnual: { $sum: '$forecastAnnualRevenue' },
              lifetimeValue: { $sum: '$lifetimeValue' },
            },
          },
        ]),
        ServiceOrder.aggregate([
          { $match: filter },
          {
            $group: {
              _id: null,
              totalServiceRevenue: { $sum: '$totalRevenue' },
              totalLabor: { $sum: '$laborRevenue' },
              totalParts: { $sum: '$partsRevenue' },
              avgOrderValue: { $avg: '$totalRevenue' },
            },
          },
        ]),
      ]);

    const t = totals[0] || {
      totalServiceRevenue: 0,
      totalLabor: 0,
      totalParts: 0,
      avgOrderValue: 0,
    };

    return res.status(200).json({
      success: true,
      data: {
        summary: {
          totalServiceRevenue: Math.round(t.totalServiceRevenue),
          totalLaborRevenue: Math.round(t.totalLabor),
          totalPartsRevenue: Math.round(t.totalParts),
          averageOrderValue: Math.round(t.avgOrderValue),
        },
        monthlyRevenue: monthlyRevenue.slice(-18).map((m) => ({
          period: `${m._id.year}-${String(m._id.month).padStart(2, '0')}`,
          laborRevenue: Math.round(m.laborRevenue),
          partsRevenue: Math.round(m.partsRevenue),
          totalRevenue: Math.round(m.totalRevenue),
          orders: m.orders,
        })),
        byVehicleSegment: vehicleSegmentRevenue.map((v) => ({
          vehicleSegment: v._id,
          vehicles: v.vehicles,
          revenueAtRisk: Math.round(v.revenueAtRisk),
          forecastAnnual: Math.round(v.forecastAnnual),
        })),
        byDealership: dealershipRevenue.map((d) => ({
          dealershipId: d._id,
          revenueAtRisk: Math.round(d.revenueAtRisk),
          forecastAnnual: Math.round(d.forecastAnnual),
          lifetimeValue: Math.round(d.lifetimeValue),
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

    const [campaigns, channelAgg, typeAgg] = await Promise.all([
      Campaign.find(campaignMatch).sort({ sendDate: -1 }).lean(),
      Campaign.aggregate([
        { $match: campaignMatch },
        {
          $group: {
            _id: '$channel',
            campaigns: { $sum: 1 },
            sent: { $sum: '$totalSent' },
            delivered: { $sum: '$delivered' },
            opened: { $sum: '$opened' },
            booked: { $sum: '$booked' },
            completed: { $sum: '$completed' },
            revenueRecovered: { $sum: '$revenueRecovered' },
            totalCost: { $sum: '$totalCost' },
          },
        },
      ]),
      Campaign.aggregate([
        { $match: campaignMatch },
        {
          $group: {
            _id: '$campaignType',
            campaigns: { $sum: 1 },
            booked: { $sum: '$booked' },
            completed: { $sum: '$completed' },
            revenueRecovered: { $sum: '$revenueRecovered' },
            totalCost: { $sum: '$totalCost' },
          },
        },
      ]),
    ]);

    const funnel = campaigns.reduce(
      (acc, c) => ({
        targeted: acc.targeted + (c.totalTargeted || 0),
        sent: acc.sent + (c.totalSent || 0),
        delivered: acc.delivered + (c.delivered || 0),
        opened: acc.opened + (c.opened || 0),
        clicked: acc.clicked + (c.clicked || 0),
        booked: acc.booked + (c.booked || 0),
        completed: acc.completed + (c.completed || 0),
        revenueRecovered: acc.revenueRecovered + (c.revenueRecovered || 0),
        totalCost: acc.totalCost + (c.totalCost || 0),
      }),
      {
        targeted: 0,
        sent: 0,
        delivered: 0,
        opened: 0,
        clicked: 0,
        booked: 0,
        completed: 0,
        revenueRecovered: 0,
        totalCost: 0,
      }
    );

    const overallRoi =
      funnel.totalCost > 0
        ? Number(
            (((funnel.revenueRecovered - funnel.totalCost) / funnel.totalCost) * 100).toFixed(
              1
            )
          )
        : 0;

    return res.status(200).json({
      success: true,
      data: {
        funnel: { ...funnel, roiPercentage: overallRoi },
        byChannel: channelAgg.map((ch) => ({
          channel: ch._id,
          campaigns: ch.campaigns,
          sent: ch.sent,
          openRate: ch.delivered > 0 ? Number(((ch.opened / ch.delivered) * 100).toFixed(1)) : 0,
          bookingRate: ch.sent > 0 ? Number(((ch.booked / ch.sent) * 100).toFixed(1)) : 0,
          completionRate: ch.sent > 0 ? Number(((ch.completed / ch.sent) * 100).toFixed(1)) : 0,
          revenueRecovered: Math.round(ch.revenueRecovered),
          totalCost: Math.round(ch.totalCost),
          roi:
            ch.totalCost > 0
              ? Number((((ch.revenueRecovered - ch.totalCost) / ch.totalCost) * 100).toFixed(1))
              : 0,
        })),
        byCampaignType: typeAgg.map((t) => ({
          campaignType: t._id,
          campaigns: t.campaigns,
          booked: t.booked,
          completed: t.completed,
          revenueRecovered: Math.round(t.revenueRecovered),
          totalCost: Math.round(t.totalCost),
        })),
      },
    });
  } catch (err) {
    return next(err);
  }
};

const getModel = async (req, res, next) => {
  try {
    const runs = await ModelRun.find().sort({ runDate: -1 }).limit(15).lean();
    const latest = runs[0] || null;

    return res.status(200).json({
      success: true,
      data: {
        latest,
        history: runs,
      },
    });
  } catch (err) {
    return next(err);
  }
};

const exportData = async (req, res, next) => {
  try {
    const filter = getDealershipScopeFilter(req.user, req.query.dealershipId);
    const format = (req.query.format || 'json').toLowerCase();
    const overview = await computeOverviewMetrics(filter, req.user);

    if (format === 'csv') {
      const rows = overview.dealershipBreakdown.map((d) => ({
        dealershipId: d.dealershipId,
        name: d.name,
        city: d.city,
        customers: d.customers,
        highRisk: d.highRisk,
        mediumRisk: d.mediumRisk,
        lowRisk: d.lowRisk,
        revenueAtRisk: d.revenueAtRisk,
        avgRiskScore: d.avgRiskScore,
      }));
      const headers = [
        'dealershipId',
        'name',
        'city',
        'customers',
        'highRisk',
        'mediumRisk',
        'lowRisk',
        'revenueAtRisk',
        'avgRiskScore',
      ];
      const csvLines = [
        headers.join(','),
        ...rows.map((r) => headers.map((h) => `"${String(r[h] ?? '').replace(/"/g, '""')}"`).join(',')),
      ];
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader(
        'Content-Disposition',
        'attachment; filename="serviceguard-analytics-summary.csv"'
      );
      return res.status(200).send(csvLines.join('\r\n'));
    }

    return res.status(200).json({
      success: true,
      exportedAt: new Date().toISOString(),
      data: overview,
    });
  } catch (err) {
    return next(err);
  }
};

module.exports = {
  getOverview,
  getRetention,
  getRevenue,
  getCampaigns,
  getModel,
  exportData,
};
