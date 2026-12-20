// Learn more: https://github.com/testing-library/jest-dom
import "@testing-library/jest-dom";
import { TextEncoder, TextDecoder } from "util";

// Polyfills for Node.js environment
global.TextEncoder = TextEncoder;
global.TextDecoder = TextDecoder;

// jsdom does not implement matchMedia, but responsive hooks use it during
// mount. Keep the result tied to the test viewport so responsive components
// can be exercised without each test installing its own partial mock.
if (typeof window !== "undefined" && !window.matchMedia) {
  Object.defineProperty(window, "matchMedia", {
    configurable: true,
    writable: true,
    value: (query) => {
      const maxWidth = query.match(/max-width:\s*(\d+)px/i);
      const minWidth = query.match(/min-width:\s*(\d+)px/i);
      const matches = Boolean(
        (!maxWidth || window.innerWidth <= Number(maxWidth[1])) &&
        (!minWidth || window.innerWidth >= Number(minWidth[1])),
      );
      const mediaQueryList = {
        matches,
        media: query,
        onchange: null,
        addListener: () => undefined,
        removeListener: () => undefined,
        addEventListener: () => undefined,
        removeEventListener: () => undefined,
        dispatchEvent: () => true,
      };
      return mediaQueryList;
    },
  });
}

// Mock Next.js router
jest.mock("next/navigation", () => ({
  useRouter() {
    return {
      push: jest.fn(),
      replace: jest.fn(),
      prefetch: jest.fn(),
      back: jest.fn(),
      pathname: "/",
      query: {},
      asPath: "/",
      refresh: jest.fn(),
    };
  },
  usePathname() {
    return "/";
  },
  useSearchParams() {
    return new URLSearchParams();
  },
  useParams() {
    return {};
  },
}));

// Mock NextAuth
jest.mock("next-auth/react", () => ({
  useSession: jest.fn(() => ({
    data: {
      user: {
        id: "test-user-id",
        name: "Test User",
        email: "test@example.com",
        role: "admin",
      },
    },
    status: "authenticated",
  })),
  signIn: jest.fn(),
  signOut: jest.fn(),
}));

// Mock next-auth for API routes
jest.mock("next-auth", () => ({
  default: jest.fn(),
}));

// Mock getServerSession for API routes
jest.mock("next-auth/next", () => ({
  getServerSession: jest.fn(() =>
    Promise.resolve({
      user: {
        id: "test-user",
        role: "admin",
        email: "admin@test.com",
      },
    })
  ),
}));

// Mock fetch globally
global.fetch = jest.fn();

// Reset mocks before each test
beforeEach(() => {
  jest.clearAllMocks();
});
