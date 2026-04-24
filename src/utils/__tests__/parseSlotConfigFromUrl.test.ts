import { parseSlotConfigFromUrl } from '../index';

/**
 * jsdom (via jest-environment-jsdom) provides a mutable window.location.
 * Each test sets the search string directly and then calls the function.
 */
const setSearch = (search: string) => {
  // jsdom allows re-assigning location via history.pushState.
  window.history.pushState({}, '', `/${search}`);
};

describe('parseSlotConfigFromUrl', () => {
  beforeEach(() => {
    setSearch('');
  });

  it('returns an empty object when no relevant params are present', () => {
    setSearch('?foo=bar&baz=qux');
    expect(parseSlotConfigFromUrl()).toEqual({});
  });

  it('parses websiteId when present', () => {
    setSearch('?websiteId=site-123');
    expect(parseSlotConfigFromUrl()).toEqual({ websiteId: 'site-123' });
  });

  it('parses a valid walletAddress and ignores an invalid one', () => {
    const valid = '0x' + 'a'.repeat(40);
    setSearch(`?walletAddress=${valid}`);
    expect(parseSlotConfigFromUrl()).toEqual({ walletAddress: valid });

    setSearch('?walletAddress=not-an-address');
    expect(parseSlotConfigFromUrl()).toEqual({});
  });

  it('parses a valid apiBaseUrl and ignores an invalid one', () => {
    setSearch('?apiBaseUrl=https%3A%2F%2Fapi.example.com');
    expect(parseSlotConfigFromUrl()).toEqual({ apiBaseUrl: 'https://api.example.com' });

    setSearch('?apiBaseUrl=not a url');
    expect(parseSlotConfigFromUrl()).toEqual({});
  });

  it('parses all three fields together', () => {
    const valid = '0x' + '1'.repeat(40);
    setSearch(
      `?websiteId=site-xyz&walletAddress=${valid}&apiBaseUrl=https%3A%2F%2Fapi.example.com`
    );
    expect(parseSlotConfigFromUrl()).toEqual({
      websiteId: 'site-xyz',
      walletAddress: valid,
      apiBaseUrl: 'https://api.example.com',
    });
  });

  it('omits fields whose values are empty strings', () => {
    setSearch('?websiteId=&walletAddress=&apiBaseUrl=');
    expect(parseSlotConfigFromUrl()).toEqual({});
  });

  it('returns an empty object when window is undefined (SSR)', () => {
    const originalWindow = global.window;
    // Simulate a non-browser environment.
    // @ts-expect-error — deliberately remove window for this test.
    delete global.window;
    try {
      expect(parseSlotConfigFromUrl()).toEqual({});
    } finally {
      global.window = originalWindow;
    }
  });
});
