/**
 * Tests for analytics utility functions
 */

import {
  trackAdEvent,
  calculateMetrics,
  getSlotMetrics,
  getWebsiteMetrics,
  getTopPerformingSlots,
  exportAnalyticsToCSV,
  AdEvent,
  AdMetrics
} from '../analytics';

describe('Analytics Utilities', () => {
  describe('trackAdEvent', () => {
    it('should create an ad event with correct properties', () => {
      const event = trackAdEvent('view', 'slot-1', 'website-1');
      
      expect(event.type).toBe('view');
      expect(event.slotId).toBe('slot-1');
      expect(event.websiteId).toBe('website-1');
      expect(event.timestamp).toBeDefined();
      expect(typeof event.timestamp).toBe('number');
    });

    it('should include metadata when provided', () => {
      const metadata = { price: '0.25', duration: '24h' };
      const event = trackAdEvent('purchase', 'slot-1', 'website-1', metadata);
      
      expect(event.metadata).toEqual(metadata);
    });

    it('should track different event types', () => {
      const viewEvent = trackAdEvent('view', 'slot-1', 'website-1');
      const clickEvent = trackAdEvent('click', 'slot-1', 'website-1');
      const purchaseEvent = trackAdEvent('purchase', 'slot-1', 'website-1');
      const errorEvent = trackAdEvent('error', 'slot-1', 'website-1');
      
      expect(viewEvent.type).toBe('view');
      expect(clickEvent.type).toBe('click');
      expect(purchaseEvent.type).toBe('purchase');
      expect(errorEvent.type).toBe('error');
    });
  });

  describe('calculateMetrics', () => {
    it('should calculate metrics correctly with no events', () => {
      const metrics = calculateMetrics([]);
      
      expect(metrics.totalViews).toBe(0);
      expect(metrics.totalClicks).toBe(0);
      expect(metrics.totalPurchases).toBe(0);
      expect(metrics.totalErrors).toBe(0);
      expect(metrics.clickThroughRate).toBe(0);
      expect(metrics.conversionRate).toBe(0);
      expect(metrics.averagePrice).toBe(0);
      expect(metrics.revenue).toBe(0);
    });

    it('should calculate metrics correctly with events', () => {
      const events: AdEvent[] = [
        { type: 'view', slotId: 'slot-1', websiteId: 'web-1', timestamp: Date.now() },
        { type: 'view', slotId: 'slot-1', websiteId: 'web-1', timestamp: Date.now() },
        { type: 'click', slotId: 'slot-1', websiteId: 'web-1', timestamp: Date.now() },
        { type: 'purchase', slotId: 'slot-1', websiteId: 'web-1', timestamp: Date.now(), metadata: { price: '0.25' } }
      ];

      const metrics = calculateMetrics(events);
      
      expect(metrics.totalViews).toBe(2);
      expect(metrics.totalClicks).toBe(1);
      expect(metrics.totalPurchases).toBe(1);
      expect(metrics.clickThroughRate).toBe(50); // 1 click / 2 views * 100
      expect(metrics.conversionRate).toBe(100); // 1 purchase / 1 click * 100
      expect(metrics.averagePrice).toBe(0.25);
      expect(metrics.revenue).toBe(0.25);
    });

    it('should calculate CTR correctly', () => {
      const events: AdEvent[] = [
        { type: 'view', slotId: 'slot-1', websiteId: 'web-1', timestamp: Date.now() },
        { type: 'view', slotId: 'slot-1', websiteId: 'web-1', timestamp: Date.now() },
        { type: 'view', slotId: 'slot-1', websiteId: 'web-1', timestamp: Date.now() },
        { type: 'view', slotId: 'slot-1', websiteId: 'web-1', timestamp: Date.now() },
        { type: 'click', slotId: 'slot-1', websiteId: 'web-1', timestamp: Date.now() }
      ];

      const metrics = calculateMetrics(events);
      expect(metrics.clickThroughRate).toBe(25); // 1 click / 4 views * 100
    });

    it('should calculate conversion rate correctly', () => {
      const events: AdEvent[] = [
        { type: 'click', slotId: 'slot-1', websiteId: 'web-1', timestamp: Date.now() },
        { type: 'click', slotId: 'slot-1', websiteId: 'web-1', timestamp: Date.now() },
        { type: 'click', slotId: 'slot-1', websiteId: 'web-1', timestamp: Date.now() },
        { type: 'click', slotId: 'slot-1', websiteId: 'web-1', timestamp: Date.now() },
        { type: 'purchase', slotId: 'slot-1', websiteId: 'web-1', timestamp: Date.now(), metadata: { price: '0.25' } }
      ];

      const metrics = calculateMetrics(events);
      expect(metrics.conversionRate).toBe(25); // 1 purchase / 4 clicks * 100
    });

    it('should calculate revenue correctly with multiple purchases', () => {
      const events: AdEvent[] = [
        { type: 'purchase', slotId: 'slot-1', websiteId: 'web-1', timestamp: Date.now(), metadata: { price: '0.25' } },
        { type: 'purchase', slotId: 'slot-1', websiteId: 'web-1', timestamp: Date.now(), metadata: { price: '0.50' } },
        { type: 'purchase', slotId: 'slot-1', websiteId: 'web-1', timestamp: Date.now(), metadata: { price: '0.75' } }
      ];

      const metrics = calculateMetrics(events);
      expect(metrics.totalPurchases).toBe(3);
      expect(metrics.revenue).toBe(1.5);
      expect(metrics.averagePrice).toBe(0.5);
    });

    it('should handle invalid price metadata gracefully', () => {
      const events: AdEvent[] = [
        { type: 'purchase', slotId: 'slot-1', websiteId: 'web-1', timestamp: Date.now(), metadata: { price: 'invalid' } },
        { type: 'purchase', slotId: 'slot-1', websiteId: 'web-1', timestamp: Date.now(), metadata: {} },
        { type: 'purchase', slotId: 'slot-1', websiteId: 'web-1', timestamp: Date.now() }
      ];

      const metrics = calculateMetrics(events);
      expect(metrics.revenue).toBe(0);
      expect(metrics.averagePrice).toBe(0);
    });
  });

  describe('getSlotMetrics', () => {
    it('should filter events by slot ID', () => {
      const events: AdEvent[] = [
        { type: 'view', slotId: 'slot-1', websiteId: 'web-1', timestamp: Date.now() },
        { type: 'view', slotId: 'slot-2', websiteId: 'web-1', timestamp: Date.now() },
        { type: 'click', slotId: 'slot-1', websiteId: 'web-1', timestamp: Date.now() }
      ];

      const metrics = getSlotMetrics(events, 'slot-1');
      expect(metrics.totalViews).toBe(1);
      expect(metrics.totalClicks).toBe(1);
    });
  });

  describe('getWebsiteMetrics', () => {
    it('should filter events by website ID', () => {
      const events: AdEvent[] = [
        { type: 'view', slotId: 'slot-1', websiteId: 'web-1', timestamp: Date.now() },
        { type: 'view', slotId: 'slot-1', websiteId: 'web-2', timestamp: Date.now() },
        { type: 'click', slotId: 'slot-1', websiteId: 'web-1', timestamp: Date.now() }
      ];

      const metrics = getWebsiteMetrics(events, 'web-1');
      expect(metrics.totalViews).toBe(1);
      expect(metrics.totalClicks).toBe(1);
    });
  });

  describe('getTopPerformingSlots', () => {
    it('should return slots sorted by revenue', () => {
      const events: AdEvent[] = [
        { type: 'purchase', slotId: 'slot-1', websiteId: 'web-1', timestamp: Date.now(), metadata: { price: '0.25' } },
        { type: 'purchase', slotId: 'slot-2', websiteId: 'web-1', timestamp: Date.now(), metadata: { price: '0.75' } },
        { type: 'purchase', slotId: 'slot-3', websiteId: 'web-1', timestamp: Date.now(), metadata: { price: '0.50' } }
      ];

      const topSlots = getTopPerformingSlots(events, 3);
      
      expect(topSlots).toHaveLength(3);
      expect(topSlots[0].slotId).toBe('slot-2');
      expect(topSlots[0].metrics.revenue).toBe(0.75);
      expect(topSlots[1].slotId).toBe('slot-3');
      expect(topSlots[2].slotId).toBe('slot-1');
    });

    it('should limit results to specified count', () => {
      const events: AdEvent[] = [
        { type: 'purchase', slotId: 'slot-1', websiteId: 'web-1', timestamp: Date.now(), metadata: { price: '0.25' } },
        { type: 'purchase', slotId: 'slot-2', websiteId: 'web-1', timestamp: Date.now(), metadata: { price: '0.75' } },
        { type: 'purchase', slotId: 'slot-3', websiteId: 'web-1', timestamp: Date.now(), metadata: { price: '0.50' } }
      ];

      const topSlots = getTopPerformingSlots(events, 2);
      expect(topSlots).toHaveLength(2);
    });
  });

  describe('exportAnalyticsToCSV', () => {
    it('should export events to CSV format', () => {
      const events: AdEvent[] = [
        { type: 'view', slotId: 'slot-1', websiteId: 'web-1', timestamp: 1234567890000 },
        { type: 'click', slotId: 'slot-2', websiteId: 'web-2', timestamp: 1234567890000, metadata: { test: 'data' } }
      ];

      const csv = exportAnalyticsToCSV(events);
      
      expect(csv).toContain('Type,Slot ID,Website ID,Timestamp,Metadata');
      expect(csv).toContain('view');
      expect(csv).toContain('slot-1');
      expect(csv).toContain('web-1');
    });

    it('should handle empty events array', () => {
      const csv = exportAnalyticsToCSV([]);
      expect(csv).toBe('Type,Slot ID,Website ID,Timestamp,Metadata');
    });

    it('should escape CSV values properly', () => {
      const events: AdEvent[] = [
        { type: 'view', slotId: 'slot-1', websiteId: 'web-1', timestamp: Date.now(), metadata: { note: 'test, with, commas' } }
      ];

      const csv = exportAnalyticsToCSV(events);
      expect(csv).toContain('"');
    });
  });
});
