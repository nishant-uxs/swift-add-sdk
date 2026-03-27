/**
 * Analytics utility for tracking ad events and performance metrics
 */

export interface AdEvent {
  type: 'view' | 'click' | 'purchase' | 'error' | 'impression';
  slotId: string;
  websiteId: string;
  timestamp: number;
  metadata?: Record<string, any>;
}

export interface AdMetrics {
  totalViews: number;
  totalClicks: number;
  totalPurchases: number;
  totalErrors: number;
  clickThroughRate: number;
  conversionRate: number;
  averagePrice: number;
  revenue: number;
}

/**
 * Track an ad event
 */
export const trackAdEvent = (
  type: AdEvent['type'],
  slotId: string,
  websiteId: string,
  metadata?: Record<string, any>
): AdEvent => {
  const event: AdEvent = {
    type,
    slotId,
    websiteId,
    timestamp: Date.now(),
    metadata
  };

  // Log to console in development
  if (process.env.NODE_ENV === 'development') {
    console.log('[Ad402 Analytics]', event);
  }

  // Send to analytics endpoint (if configured)
  if (typeof window !== 'undefined' && (window as any).__AD402_ANALYTICS_ENABLED__) {
    sendAnalyticsEvent(event);
  }

  return event;
};

/**
 * Calculate metrics from events
 */
export const calculateMetrics = (events: AdEvent[]): AdMetrics => {
  const views = events.filter(e => e.type === 'view').length;
  const clicks = events.filter(e => e.type === 'click').length;
  const purchases = events.filter(e => e.type === 'purchase').length;
  const errors = events.filter(e => e.type === 'error').length;

  const clickThroughRate = views > 0 ? (clicks / views) * 100 : 0;
  const conversionRate = clicks > 0 ? (purchases / clicks) * 100 : 0;

  const purchaseEvents = events.filter(e => e.type === 'purchase');
  const totalRevenue = purchaseEvents.reduce((sum, e) => {
    return sum + (parseFloat(e.metadata?.price || '0') || 0);
  }, 0);
  const averagePrice = purchases > 0 ? totalRevenue / purchases : 0;

  return {
    totalViews: views,
    totalClicks: clicks,
    totalPurchases: purchases,
    totalErrors: errors,
    clickThroughRate: Math.round(clickThroughRate * 100) / 100,
    conversionRate: Math.round(conversionRate * 100) / 100,
    averagePrice: Math.round(averagePrice * 100) / 100,
    revenue: Math.round(totalRevenue * 100) / 100
  };
};

/**
 * Send analytics event to server
 */
const sendAnalyticsEvent = async (event: AdEvent): Promise<void> => {
  try {
    const apiBaseUrl = (window as any).__AD402_API_BASE_URL__ || 'https://ad402.io';
    await fetch(`${apiBaseUrl}/api/analytics`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(event)
    });
  } catch (error) {
    // Silently fail - analytics should not break the app
    if (process.env.NODE_ENV === 'development') {
      console.error('[Ad402 Analytics] Failed to send event:', error);
    }
  }
};

/**
 * Get metrics for a specific slot
 */
export const getSlotMetrics = (events: AdEvent[], slotId: string): AdMetrics => {
  const slotEvents = events.filter(e => e.slotId === slotId);
  return calculateMetrics(slotEvents);
};

/**
 * Get metrics for a specific website
 */
export const getWebsiteMetrics = (events: AdEvent[], websiteId: string): AdMetrics => {
  const websiteEvents = events.filter(e => e.websiteId === websiteId);
  return calculateMetrics(websiteEvents);
};

/**
 * Get top performing slots
 */
export const getTopPerformingSlots = (
  events: AdEvent[],
  limit: number = 10
): Array<{ slotId: string; metrics: AdMetrics }> => {
  const slotIds = [...new Set(events.map(e => e.slotId))];
  
  const slotMetrics = slotIds.map(slotId => ({
    slotId,
    metrics: getSlotMetrics(events, slotId)
  }));

  return slotMetrics
    .sort((a, b) => b.metrics.revenue - a.metrics.revenue)
    .slice(0, limit);
};

/**
 * Export analytics data to CSV
 */
export const exportAnalyticsToCSV = (events: AdEvent[]): string => {
  const headers = ['Type', 'Slot ID', 'Website ID', 'Timestamp', 'Metadata'];
  const rows = events.map(e => [
    e.type,
    e.slotId,
    e.websiteId,
    new Date(e.timestamp).toISOString(),
    JSON.stringify(e.metadata || {})
  ]);

  const csv = [
    headers.join(','),
    ...rows.map(row => row.map(cell => `"${cell}"`).join(','))
  ].join('\n');

  return csv;
};

/**
 * Download analytics data as CSV
 */
export const downloadAnalyticsCSV = (events: AdEvent[], filename: string = 'ad402-analytics.csv'): void => {
  if (typeof window === 'undefined') return;

  const csv = exportAnalyticsToCSV(events);
  const blob = new Blob([csv], { type: 'text/csv' });
  const url = window.URL.createObjectURL(blob);
  
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  
  window.URL.revokeObjectURL(url);
};
