import {
  ArrowDown,
  ArrowRight,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CircleUserRound,
  Clock3,
  Coffee,
  FileUp,
  Filter,
  Globe2,
  Heart,
  Leaf,
  LogOut,
  Menu as MenuIcon,
  Minus,
  Moon,
  PackageCheck,
  Plus,
  QrCode,
  Search,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Store,
  Sun,
  Timer,
  Trash2,
  Truck,
  UserRound,
  Wallet,
  X,
} from "lucide-react";
import { QRCodeSVG } from "qrcode.react";

import { EmptyAccess } from "@/components/breakbite/empty-access";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import lunchPhoto from "@/assets/breakbite-lunch.jpg";
import { formatOrderTime, formatStatus, weekdayName } from "@/lib/breakbite-format";
import {
  categories,
  menuItems as bundledMenu,
  shopNames,
  tagLabels,
  type FoodCategory,
} from "@/lib/breakbite-menu";
import { isValidCutoffMinutes, isValidMenuPrice } from "@/lib/breakbite-rules";
import { toast } from "sonner";

import type { Role } from "@/lib/breakbite.functions";
import type { ShopQueueRow } from "../types";
import type { StorefrontContext } from "../use-storefront";

// Admin view — extracted from the storefront route. The JSX is unchanged;
// every value it reads comes from the shared storefront controller.
export function AdminView(ctx: StorefrontContext) {
  const {
    category,
    password,
    studentId,
    csvFile,
    staffRole,
    setStaffRole,
    staffUserId,
    setStaffUserId,
    staffShopId,
    setStaffShopId,
    cutoffDrafts,
    setCutoffDrafts,
    newShopName,
    setNewShopName,
    shopPasswordDrafts,
    setShopPasswordDrafts,
    productDraft,
    setProductDraft,
    t,
    account,
    roles,
    isAdmin,
    dbItems,
    shops,
    inventory,
    admin,
    mergedMenu,
    approveMutation,
    importMutation,
    toggleMutation,
    scheduleMutation,
    cutoffMutation,
    staffMutation,
    createShopMutation,
    shopActiveMutation,
    shopPasswordMutation,
    shopPasswordResetMutation,
    createMenuMutation,
    archiveMenuMutation,
    selectedName,
    showAuth,
    importCsvFile,
    csvInput,
  } = ctx;
  return (
    <section className="bb-section bb-workspace">
      <div className="bb-page-heading">
        <div>
          <p className="bb-eyebrow">ISTA HAY HASSANI 1 · ADMINISTRATION</p>
          <h1>Operations overview</h1>
        </div>
        <Badge variant="status">
          <ShieldCheck />
          {admin?.shops.length ?? shops.length} partner shops
        </Badge>
      </div>
      {!isAdmin ? (
        <EmptyAccess text="Admin accounts only." onSignIn={() => showAuth()} />
      ) : (
        <>
          <div className="bb-ops-stats">
            <div>
              <span>
                <Store />
              </span>
              <strong>{admin?.shops.length ?? 0}</strong>
              <small>{t.shops}</small>
            </div>
            <div>
              <span>
                <UserRound />
              </span>
              <strong>{admin?.students.length ?? 0}</strong>
              <small>Imported students</small>
            </div>
            <div>
              <span>
                <Clock3 />
              </span>
              <strong>15 min</strong>
              <small>{t.cutoff}</small>
            </div>
          </div>
          <section className="bb-admin-panel bb-student-panel">
            <div className="bb-ops-heading">
              <div>
                <p className="bb-eyebrow">CATALOG MANAGEMENT</p>
                <h2>Products</h2>
              </div>
            </div>
            <form
              className="bb-student-claim"
              onSubmit={(event) => {
                event.preventDefault();
                createMenuMutation.mutate({
                  data: { ...productDraft, price: Number(productDraft.price) },
                });
              }}
            >
              <label>
                Product name (English)
                <Input
                  required
                  maxLength={80}
                  value={productDraft.name}
                  onChange={(event) =>
                    setProductDraft((draft) => ({ ...draft, name: event.target.value }))
                  }
                />
              </label>
              <label>
                Product name (French)
                <Input
                  required
                  maxLength={80}
                  value={productDraft.nameFr}
                  onChange={(event) =>
                    setProductDraft((draft) => ({ ...draft, nameFr: event.target.value }))
                  }
                />
              </label>
              <label>
                Product name (Arabic)
                <Input
                  required
                  maxLength={80}
                  dir="rtl"
                  value={productDraft.nameAr}
                  onChange={(event) =>
                    setProductDraft((draft) => ({ ...draft, nameAr: event.target.value }))
                  }
                />
              </label>
              <label>
                Partner shop
                <select
                  required
                  className="bb-product-select"
                  value={productDraft.shopId}
                  onChange={(event) =>
                    setProductDraft((draft) => ({ ...draft, shopId: event.target.value }))
                  }
                >
                  <option value="">Choose a shop</option>
                  {(admin?.shops ?? []).map((shop) => (
                    <option value={shop.id} key={shop.id}>
                      {shop.name}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Category
                <select
                  className="bb-product-select"
                  value={productDraft.category}
                  onChange={(event) =>
                    setProductDraft((draft) => ({
                      ...draft,
                      category: event.target.value as FoodCategory,
                    }))
                  }
                >
                  {categories
                    .filter((value) => value !== "All")
                    .map((value) => (
                      <option value={value} key={value}>
                        {value}
                      </option>
                    ))}
                </select>
              </label>
              <label>
                Price (MAD)
                <Input
                  required
                  type="number"
                  min="0"
                  max="20"
                  step="0.01"
                  value={productDraft.price}
                  onChange={(event) =>
                    setProductDraft((draft) => ({ ...draft, price: event.target.value }))
                  }
                />
              </label>
              <label>
                Food emoji
                <Input
                  required
                  maxLength={8}
                  value={productDraft.emoji}
                  onChange={(event) =>
                    setProductDraft((draft) => ({ ...draft, emoji: event.target.value }))
                  }
                />
              </label>
              <Button
                type="submit"
                variant="brand"
                disabled={createMenuMutation.isPending || !admin?.shops.length}
              >
                <Plus />
                Add product
              </Button>
            </form>
            <div className="bb-inventory-list">
              {dbItems.map((item) => (
                <div className="bb-inventory-row bb-admin-product-row" key={item.id}>
                  <span>{item.emoji}</span>
                  <strong>{selectedName(mergedMenu.find((entry) => entry.id === item.id))}</strong>
                  <small>
                    {shops.find((shop) => shop.id === item.shop_id)?.name ?? item.shop_id}
                  </small>
                  <span>{Number(item.price)} MAD</span>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={archiveMenuMutation.isPending}
                    aria-label={`Remove ${item.name} from menu`}
                    onClick={() =>
                      archiveMenuMutation.mutate({ data: { itemId: item.id, active: false } })
                    }
                  >
                    <Trash2 />
                    Remove
                  </Button>
                </div>
              ))}
              {!dbItems.length ? <p>No active products are available yet.</p> : null}
            </div>
          </section>
          <div className="bb-admin-grid">
            <section className="bb-admin-panel">
              <div className="bb-ops-heading">
                <div>
                  <p className="bb-eyebrow">PARTNER + CONTRACT APPROVAL</p>
                  <h2>{t.shops}</h2>
                </div>
              </div>
              {admin?.shops.map((shop) => (
                <div className="bb-admin-shop" key={shop.id}>
                  <span className="bb-shop-icon">
                    <Store />
                  </span>
                  <div>
                    <strong>{shop.name}</strong>
                    <small>
                      {shop.active ? "Active partner" : "Paused"} · cutoff {shop.cutoff_minutes} min
                    </small>
                    <label className="bb-admin-cutoff">
                      Order cutoff (min)
                      <Input
                        type="number"
                        min="10"
                        max="30"
                        aria-label={`Order cutoff ${shop.name} minutes`}
                        value={cutoffDrafts[shop.id] ?? String(shop.cutoff_minutes)}
                        onChange={(event) =>
                          setCutoffDrafts((draft) => ({ ...draft, [shop.id]: event.target.value }))
                        }
                        onBlur={(event) => {
                          const cutoffMinutes = Number(event.currentTarget.value);
                          if (
                            isValidCutoffMinutes(cutoffMinutes) &&
                            cutoffMinutes !== shop.cutoff_minutes
                          )
                            cutoffMutation.mutate({ data: { shopId: shop.id, cutoffMinutes } });
                          else if (!isValidCutoffMinutes(cutoffMinutes)) {
                            setCutoffDrafts((draft) => ({
                              ...draft,
                              [shop.id]: String(shop.cutoff_minutes),
                            }));
                            toast.error("Order cutoff must be between 10 and 30 minutes.");
                          }
                        }}
                      />
                    </label>
                  </div>
                  <Button
                    variant={shop.contract_approved ? "outline" : "brand"}
                    size="sm"
                    onClick={() =>
                      approveMutation.mutate({
                        data: {
                          shopId: shop.id,
                          approved: !shop.contract_approved,
                        },
                      })
                    }
                  >
                    {shop.contract_approved ? "Revoke" : "Approve"}
                  </Button>
                </div>
              ))}
            </section>
            <section className="bb-admin-panel">
              <div className="bb-ops-heading">
                <div>
                  <p className="bb-eyebrow">MONDAY TO FRIDAY · CASABLANCA</p>
                  <h2>{t.schedule}</h2>
                </div>
              </div>
              {admin?.schedules.map((schedule) => (
                <div className="bb-schedule-row" key={schedule.id}>
                  <strong>{schedule.label}</strong>
                  <span>{weekdayName(schedule.weekday)}</span>
                  <Input
                    type="time"
                    aria-label={`${schedule.label} ${weekdayName(schedule.weekday)} start`}
                    defaultValue={schedule.starts_at.slice(0, 5)}
                    onBlur={(event) => {
                      if (
                        event.target.value &&
                        event.target.value !== schedule.starts_at.slice(0, 5)
                      )
                        scheduleMutation.mutate({
                          data: {
                            scheduleId: schedule.id,
                            startsAt: event.target.value,
                            endsAt: schedule.ends_at,
                          },
                        });
                    }}
                  />
                  <span>—</span>
                  <Input
                    type="time"
                    aria-label={`${schedule.label} ${weekdayName(schedule.weekday)} end`}
                    defaultValue={schedule.ends_at.slice(0, 5)}
                    onBlur={(event) => {
                      if (event.target.value && event.target.value !== schedule.ends_at.slice(0, 5))
                        scheduleMutation.mutate({
                          data: {
                            scheduleId: schedule.id,
                            startsAt: schedule.starts_at,
                            endsAt: event.target.value,
                          },
                        });
                    }}
                  />
                </div>
              ))}
            </section>
          </div>
          <section className="bb-admin-panel bb-student-panel">
            <div className="bb-ops-heading">
              <div>
                <p className="bb-eyebrow">CSV · NAME, CLASS TAG, NATIONAL ID</p>
                <h2>{t.studentsAdmin}</h2>
              </div>
              <label className="bb-csv-upload">
                <FileUp />
                <span>{csvFile?.name ?? t.importCsv}</span>
                <input type="file" accept=".csv,text/csv" onChange={csvInput} />
              </label>
              <Button
                variant="brand"
                size="sm"
                disabled={!csvFile || importMutation.isPending}
                onClick={importCsvFile}
              >
                {t.importCsv}
                <ArrowRight />
              </Button>
            </div>
            {admin?.students.length ? (
              admin.students.map((student) => (
                <div className="bb-student-row" key={student.student_id}>
                  <span className="bb-student-avatar">
                    {(student.display_name || student.student_id).slice(0, 1).toUpperCase()}
                  </span>
                  <div>
                    <strong>{student.display_name || student.student_id}</strong>
                    <small>
                      {student.class_tag || "—"} · {student.student_id}
                    </small>
                  </div>
                  <Badge variant={student.enabled ? "safe" : "warning"}>
                    {student.enabled ? "Enabled" : "Blocked"}
                  </Badge>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      toggleMutation.mutate({
                        data: { studentId: student.student_id, enabled: !student.enabled },
                      })
                    }
                  >
                    {student.enabled ? "Block" : "Unblock"}
                  </Button>
                </div>
              ))
            ) : (
              <p className="bb-empty-inline">National IDs appear here after a CSV import.</p>
            )}
          </section>
          <section className="bb-admin-panel bb-staff-panel">
            <div className="bb-ops-heading">
              <div>
                <p className="bb-eyebrow">VERIFIED ACCOUNT</p>
                <h2>Assign staff access</h2>
              </div>
            </div>
            <div className="bb-staff-controls">
              <Input
                aria-label="Verified account ID"
                placeholder="Account ID"
                value={staffUserId}
                onChange={(event) => setStaffUserId(event.target.value)}
              />
              <select
                aria-label="Staff role"
                value={staffRole}
                onChange={(event) => setStaffRole(event.target.value as Role)}
              >
                <option value="shop">Shop staff</option>
                <option value="stand">Pickup staff</option>
              </select>
              {staffRole === "shop" ? (
                <select
                  aria-label="Shop assignment"
                  value={staffShopId}
                  onChange={(event) => setStaffShopId(event.target.value)}
                >
                  <option value="">Choose a shop</option>
                  {(admin?.shops ?? []).map((shop) => (
                    <option key={shop.id} value={shop.id}>
                      {shop.name}
                    </option>
                  ))}
                </select>
              ) : null}
              <Button
                variant="brand"
                disabled={!staffUserId || (staffRole === "shop" && !staffShopId)}
                onClick={() =>
                  staffMutation.mutate({
                    data: {
                      userId: staffUserId,
                      role: staffRole,
                      ...(staffRole === "shop" ? { shopId: staffShopId } : {}),
                    },
                  })
                }
              >
                Assign role
                <ArrowRight />
              </Button>
            </div>
            {admin?.accounts.map((person) => (
              <div className="bb-student-row" key={person.id}>
                <span className="bb-student-avatar">
                  <CircleUserRound />
                </span>
                <div>
                  <strong>{person.display_name || person.student_id || "Verified account"}</strong>
                  <small>
                    {person.class_tag || "No class"} · {person.id}
                  </small>
                </div>
                <div className="bb-role-badges">
                  {person.roles.map((role) => (
                    <Badge variant="soft" key={role}>
                      {role}
                    </Badge>
                  ))}
                </div>
              </div>
            ))}
          </section>
          <section className="bb-admin-panel">
            <div className="bb-ops-heading">
              <div>
                <p className="bb-eyebrow">PARTNER SHOPS</p>
                <h2>Shops &amp; passwords</h2>
              </div>
              <span className="bb-live-label">
                <i /> Typing “shop” opens the shop desk
              </span>
            </div>
            <div className="bb-staff-controls">
              <Input
                aria-label="New shop name"
                placeholder="New shop name"
                value={newShopName}
                onChange={(event) => setNewShopName(event.target.value)}
              />
              <Button
                variant="brand"
                disabled={newShopName.trim().length < 2 || createShopMutation.isPending}
                onClick={() => createShopMutation.mutate({ data: { name: newShopName.trim() } })}
              >
                Add shop
                <ArrowRight />
              </Button>
            </div>
            {(admin?.shops ?? []).map((shop) => (
              <div className="bb-staff-shop" key={shop.id}>
                <div className="bb-staff-shop-head">
                  <div>
                    <strong>{shop.name}</strong>
                    <small> · {shop.id}</small>
                  </div>
                  <Badge variant={shop.active ? "safe" : "warning"}>
                    {shop.active ? "Active" : "Removed"}
                  </Badge>
                </div>
                <div className="bb-staff-controls">
                  <Input
                    aria-label={`New password for ${shop.name}`}
                    placeholder="New password"
                    type="password"
                    autoComplete="new-password"
                    value={shopPasswordDrafts[shop.id] ?? ""}
                    onChange={(event) =>
                      setShopPasswordDrafts((prev) => ({
                        ...prev,
                        [shop.id]: event.target.value,
                      }))
                    }
                  />
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={
                      (shopPasswordDrafts[shop.id] ?? "").trim().length < 4 ||
                      shopPasswordMutation.isPending
                    }
                    onClick={() =>
                      shopPasswordMutation.mutate({
                        data: {
                          shopId: shop.id,
                          password: (shopPasswordDrafts[shop.id] ?? "").trim(),
                        },
                      })
                    }
                  >
                    Save password
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    disabled={shopPasswordResetMutation.isPending}
                    onClick={() => shopPasswordResetMutation.mutate({ data: { shopId: shop.id } })}
                  >
                    Reset password
                  </Button>
                  <Button
                    variant={shop.active ? "outline" : "brand"}
                    size="sm"
                    disabled={shopActiveMutation.isPending}
                    onClick={() =>
                      shopActiveMutation.mutate({
                        data: { shopId: shop.id, active: !shop.active },
                      })
                    }
                  >
                    {shop.active ? "Remove shop" : "Restore shop"}
                  </Button>
                </div>
              </div>
            ))}
          </section>
        </>
      )}
    </section>
  );
}
