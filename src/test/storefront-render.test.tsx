import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// Mock the server-function layer: these tests exercise the rendered storefront,
// not the SQLite backend (which has its own suite in backend-ops.test.ts).
vi.mock("@/lib/breakbite.functions", () => ({
  approveShop: vi.fn(),
  assignStaff: vi.fn(),
  cancelMyOrder: vi.fn(),
  claimStudent: vi.fn(),
  confirmPickup: vi.fn(),
  createMenuItem: vi.fn(),
  createShop: vi.fn(),
  getAdminData: vi.fn(),
  resetShopPassword: vi.fn(),
  setShopActive: vi.fn(),
  setShopPassword: vi.fn(),
  getMenu: vi.fn(),
  unlockAdmin: vi.fn(),
  unlockShop: vi.fn(),
  getStudentBreaks: vi.fn(),
  getMyAccount: vi.fn(),
  getMyOrders: vi.fn(),
  getPickupQueue: vi.fn(),
  getShopQueue: vi.fn(),
  importStudents: vi.fn(),
  markOrderAtStand: vi.fn(),
  placeOrder: vi.fn(),
  saveBreakTime: vi.fn(),
  saveItemStock: vi.fn(),
  saveMenuItem: vi.fn(),
  setMenuItemActive: vi.fn(),
  toggleStudent: vi.fn(),
  saveShopCutoff: vi.fn(),
  updateShopOrder: vi.fn(),
}));

// The storefront only needs useRouter().invalidate; a full router is overkill.
vi.mock("@tanstack/react-router", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@tanstack/react-router")>();
  return { ...actual, useRouter: () => ({ invalidate: vi.fn() }) };
});

vi.mock("sonner", () => ({
  toast: Object.assign(vi.fn(), {
    success: vi.fn(),
    error: vi.fn(),
    info: vi.fn(),
  }),
}));

import {
  getAdminData,
  getMenu,
  getMyAccount,
  getMyOrders,
  getPickupQueue,
  getShopQueue,
  getStudentBreaks,
  placeOrder,
  updateShopOrder,
} from "@/lib/breakbite.functions";
import { toast } from "sonner";
import { BreakBite } from "@/routes/index";

const BREAK = {
  id: "break-1",
  group_id: "g1",
  starts_at: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
  ends_at: new Date(Date.now() + 90 * 60 * 1000).toISOString(),
  label: "Pause de midi",
  active: true,
};

const MENU = {
  items: [
    {
      id: "msemen-01",
      shop_id: "shop-1",
      name: "Msemen",
      name_fr: "Msemen",
      name_ar: "مسمن",
      category: "Morning",
      price: 8,
      emoji: "🥞",
      tags: ["vegetarian"],
      hot_extra: 2,
      heatable: true,
      active: true,
      halal: true,
    },
  ],
  shops: [{ id: "shop-1", name: "Dar Msemen", cutoff_minutes: 20 }],
  inventory: [{ item_id: "msemen-01", break_id: "break-1", stock: 10 }],
  breaks: [BREAK],
};

const EMPTY_ADMIN = {
  shops: [],
  students: [],
  schedules: [],
  breaks: [],
  accounts: [],
};

function renderApp() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <BreakBite />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(getMenu).mockResolvedValue(MENU as never);
  vi.mocked(getMyAccount).mockResolvedValue({ userId: "u1", profile: null, roles: [] } as never);
  vi.mocked(getStudentBreaks).mockResolvedValue([] as never);
  vi.mocked(getMyOrders).mockResolvedValue([] as never);
  vi.mocked(getPickupQueue).mockResolvedValue([] as never);
  vi.mocked(getAdminData).mockResolvedValue(EMPTY_ADMIN as never);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

async function openSignIn() {
  renderApp();
  await screen.findByRole("heading", { name: /Ta pause, sans la queue/ });
  fireEvent.click(screen.getByRole("button", { name: "Connexion" }));
}

describe("Storefront", () => {
  it("renders the hero in French by default", async () => {
    renderApp();
    expect(await screen.findByRole("heading", { name: /Ta pause, sans la queue/ })).toBeVisible();
  });

  it("switches the interface language to English", async () => {
    renderApp();
    await screen.findByRole("heading", { name: /Ta pause, sans la queue/ });

    fireEvent.change(screen.getByLabelText("Langue"), { target: { value: "en" } });

    expect(await screen.findByRole("heading", { name: /without the queue/ })).toBeVisible();
  });

  it("adds an item and serves it hot without crashing", async () => {
    // Regression: toggling "serve hot" used to throw because isValidMenuPrice
    // was called but never imported in this route.
    renderApp();
    await screen.findByRole("heading", { name: /Ta pause, sans la queue/ });

    fireEvent.click(screen.getAllByRole("button", { name: /Découvrir le menu/ })[0]!);
    const add = await screen.findByRole("button", { name: "Ajouter" });
    fireEvent.click(add);

    const hot = await screen.findByRole("checkbox");
    fireEvent.click(hot);

    expect(hot).toBeChecked();
  });
});

describe("Role gates", () => {
  it("hides privileged navigation from a signed-out visitor", async () => {
    renderApp();
    await screen.findByRole("heading", { name: /Ta pause, sans la queue/ });
    expect(screen.queryByRole("button", { name: "Admin" })).toBeNull();
  });

  it("shows the admin workspace to an admin account", async () => {
    vi.mocked(getMyAccount).mockResolvedValue({
      userId: "u1",
      profile: {
        display_name: "Boss",
        class_tag: null,
        phone: null,
        shop_id: null,
        student_id: null,
      },
      roles: ["admin"],
    } as never);

    renderApp();

    expect(await screen.findByRole("button", { name: "Admin" })).toBeVisible();
  });
});

describe("Auth flow", () => {
  it("posts the sign-in form to the auth API", async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ user: {} }) });
    vi.stubGlobal("fetch", fetchMock);

    await openSignIn();
    fireEvent.change(screen.getByLabelText("Adresse e-mail"), {
      target: { value: "etudiant@ofppt-edu.ma" },
    });
    fireEvent.change(screen.getByLabelText("Mot de passe"), {
      target: { value: "password-12345" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Continuer/ }));

    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("/api/auth/signin");
    expect(JSON.parse(String(init.body))).toMatchObject({
      email: "etudiant@ofppt-edu.ma",
      password: "password-12345",
    });
  });

  it("rejects a non-OFPPT email before reaching the API", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    await openSignIn();
    fireEvent.change(screen.getByLabelText("Adresse e-mail"), {
      target: { value: "someone@gmail.com" },
    });
    fireEvent.change(screen.getByLabelText("Mot de passe"), {
      target: { value: "password-12345" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Continuer/ }));

    await waitFor(() => expect(vi.mocked(toast.error)).toHaveBeenCalled());
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe("Cart & checkout", () => {
  async function addFirstItemToCart() {
    renderApp();
    await screen.findByRole("heading", { name: /Ta pause, sans la queue/ });
    fireEvent.click(screen.getAllByRole("button", { name: /Découvrir le menu/ })[0]!);
    fireEvent.click(await screen.findByRole("button", { name: "Ajouter" }));
    // The header cart button and the mobile-nav cart button share a label.
    fireEvent.click(screen.getAllByRole("button", { name: "Mon sac" })[0]!);
    return screen.findByRole("dialog", { name: "Mon sac" });
  }

  it("shows the item and total in the cart drawer", async () => {
    const drawer = await addFirstItemToCart();
    expect(within(drawer).getByText("Msemen")).toBeVisible();
    expect(within(drawer).getByText("8.00 MAD")).toBeVisible();
  });

  it("places an order for a signed-in student", async () => {
    vi.mocked(getMyAccount).mockResolvedValue({
      userId: "u1",
      profile: {
        display_name: "Sara",
        class_tag: "DEV101",
        phone: null,
        shop_id: null,
        student_id: "CIN123",
      },
      roles: ["student"],
    } as never);
    vi.mocked(getStudentBreaks).mockResolvedValue([BREAK] as never);

    const drawer = await addFirstItemToCart();
    const place = within(drawer).getByRole("button", { name: /Commander/ });
    await waitFor(() => expect(place).toBeEnabled());
    fireEvent.click(place);

    await waitFor(() => expect(vi.mocked(placeOrder)).toHaveBeenCalledTimes(1));
    const call = vi.mocked(placeOrder).mock.calls[0]![0] as {
      data: { breakId: string; items: Array<{ itemId: string; quantity: number; hot: boolean }> };
    };
    expect(call.data.breakId).toBe("break-1");
    expect(call.data.items).toEqual([{ itemId: "msemen-01", quantity: 1, hot: false }]);
  });
});

describe("Shop desk", () => {
  it("lists the queue and confirms an order", async () => {
    vi.mocked(getMyAccount).mockResolvedValue({
      userId: "u1",
      profile: {
        display_name: "Chef",
        class_tag: null,
        phone: null,
        shop_id: "shop-1",
        student_id: null,
      },
      roles: ["shop"],
    } as never);
    vi.mocked(getShopQueue).mockResolvedValue({
      shops: [{ id: "shop-1", name: "Dar Msemen", cutoff_minutes: 20 }],
      selectedShop: { id: "shop-1", name: "Dar Msemen", cutoff_minutes: 20 },
      orders: [
        {
          suborder_id: "sub-1",
          order_id: "ord-1",
          pickup_code: "123456",
          order_status: "placed",
          suborder_status: "placed",
          student_name: "Sara",
          class_tag: "DEV101",
          break_label: "Pause de midi",
          items: [{ name: "Msemen", quantity: 1, hot: false, unitPrice: 8 }],
          total: 8,
        },
      ],
    } as never);

    renderApp();
    await screen.findByRole("heading", { name: /Ta pause, sans la queue/ });
    fireEvent.click(await screen.findByRole("button", { name: "Espace boutique" }));

    expect(await screen.findByText("Sara")).toBeVisible();
    expect(screen.getByText("123456")).toBeVisible();

    fireEvent.click(screen.getByRole("button", { name: /Confirmer/ }));

    await waitFor(() => expect(vi.mocked(updateShopOrder)).toHaveBeenCalledTimes(1));
    expect(vi.mocked(updateShopOrder).mock.calls[0]![0]).toMatchObject({
      data: { suborderId: "sub-1", status: "accepted" },
    });
  });
});
