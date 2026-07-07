const puppeteer = {
  launch: jest.fn(),
};

export default puppeteer;
export const launch = puppeteer.launch;
