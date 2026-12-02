import { createFakeMcp, createTestConfig } from "./helpers/moduleHarness";

// No real browser: the WebDriver builder and the driver services are mocked 🦄
const mockDriver = {
  manage: () => ({ setTimeouts: jest.fn(), window: () => ({ maximize: jest.fn() }) }),
  get: jest.fn(),
  sleep: jest.fn(),
  quit: jest.fn(),
};
const mockBuilder = {
  forBrowser: jest.fn(),
  setChromeService: jest.fn(),
  setFirefoxService: jest.fn(),
  setEdgeService: jest.fn(),
  build: jest.fn(),
};
const mockService = (browser: string) => ({ ServiceBuilder: jest.fn((path) => ({ browser, path })) });

jest.mock('selenium-webdriver', () => ({
  Builder: jest.fn(() => mockBuilder),
  Browser: { CHROME: 'chrome', EDGE: 'MicrosoftEdge', FIREFOX: 'firefox' },
  By: {},
  Key: {},
}));
jest.mock('selenium-webdriver/chrome.js', () => mockService('chrome'));
jest.mock('selenium-webdriver/edge.js', () => mockService('edge'));
jest.mock('selenium-webdriver/firefox.js', () => mockService('firefox'));

import { mcpSelenium } from "../mods/selenium";

describe("mcpSelenium", () => {
  const setup = async (selenium: any = {}) => {
    const { config } = createTestConfig({ selenium });
    const mcp = createFakeMcp();
    await mcpSelenium.register(config, mcp, undefined);
    return { config, mcp };
  };

  beforeEach(() => {
    jest.clearAllMocks();
    mockBuilder.forBrowser.mockReturnValue(mockBuilder);
    mockBuilder.build.mockResolvedValue(mockDriver);
    mcpSelenium.sessions = {};
  });

  it("starts firefox by default", async () => {
    const { mcp } = await setup();
    const result = await mcp.tools['seleniumstart'].handler({ url: 'https://example.com' });
    const sessionId = result.content[0].text;
    expect(mockBuilder.forBrowser).toHaveBeenCalledWith('firefox');
    expect(mockDriver.get).toHaveBeenCalledWith('https://example.com');
    expect(mcpSelenium.sessions[sessionId].browser).toBe('firefox');
    expect(mockBuilder.setFirefoxService).not.toHaveBeenCalled();
  });

  it("uses the browser from config.selenium.browser", async () => {
    const { mcp } = await setup({ browser: 'Chrome' });
    await mcp.tools['seleniumstart'].handler({ url: 'https://example.com' });
    expect(mockBuilder.forBrowser).toHaveBeenCalledWith('chrome');
  });

  it("lets the start tool override the browser", async () => {
    const { mcp } = await setup({ browser: 'firefox' });
    await mcp.tools['seleniumstart'].handler({ url: 'https://example.com', browser: 'edge' });
    expect(mockBuilder.forBrowser).toHaveBeenCalledWith('MicrosoftEdge');
  });

  it("passes a single driverPath to the default browser only", async () => {
    const { mcp } = await setup({ browser: 'chrome', driverPath: 'C:/tools/chromedriver.exe' });
    await mcp.tools['seleniumstart'].handler({ url: 'https://example.com' });
    expect(mockBuilder.setChromeService).toHaveBeenCalledWith({ browser: 'chrome', path: 'C:/tools/chromedriver.exe' });

    await mcp.tools['seleniumstart'].handler({ url: 'https://example.com', browser: 'firefox' });
    expect(mockBuilder.setFirefoxService).not.toHaveBeenCalled();
  });

  it("supports a driverPath per browser", async () => {
    const { mcp } = await setup({ driverPath: { chrome: 'chromedriver.exe', firefox: 'geckodriver.exe' } });
    await mcp.tools['seleniumstart'].handler({ url: 'https://example.com', browser: 'chrome' });
    await mcp.tools['seleniumstart'].handler({ url: 'https://example.com' });
    expect(mockBuilder.setChromeService).toHaveBeenCalledWith({ browser: 'chrome', path: 'chromedriver.exe' });
    expect(mockBuilder.setFirefoxService).toHaveBeenCalledWith({ browser: 'firefox', path: 'geckodriver.exe' });
    expect(mockBuilder.setEdgeService).not.toHaveBeenCalled();
  });

  it("rejects an unsupported default browser", async () => {
    const { config } = createTestConfig({ selenium: { browser: 'netscape' } });
    const mcp = createFakeMcp();
    await expect(mcpSelenium.register(config, mcp, undefined)).rejects.toThrow('Unsupported selenium.browser "netscape"');
    expect(Object.keys(mcp.tools)).toHaveLength(0);
  });

  it("refuses an unsupported browser on start without building a driver", async () => {
    const { mcp } = await setup();
    const result = await mcp.tools['seleniumstart'].handler({ url: 'https://example.com', browser: 'safari' });
    expect(result.content[0].text).toContain('Unsupported browser "safari"');
    expect(mockBuilder.build).not.toHaveBeenCalled();
  });
});
