import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { CartLine, DeliveryStage, EventKind, Material, Order, OrderEvent, Profile, Role, UnitKey } from './types';
import { needsPayment } from './types';
import {
  type QuoteResult,
  type SignupResult,
  DEFAULT_UPI,
  archiveSupabaseOrders,
  cancelSupabaseOrder,
  createLocalAccount,
  createSupabaseAccount,
  deleteLocalPerson,
  deleteSupabaseAccount,
  fetchSupabaseMaterials,
  fetchSupabaseOrders,
  fetchSupabasePeople,
  fetchSupabaseSettings,
  insertSupabaseOrder,
  isSupabaseMode,
  loadCart,
  loadLocalOrders,
  loadLocalPeople,
  loadLocalSession,
  loadLocalSettings,
  loadMaterials,
  loginLocal,
  ownerLogin,
  logoutLocal,
  OWNER_EMAIL,
  makeOrderCode,
  onPeerSync,
  patchSupabaseAccount,
  persistLocalMaterials,
  persistLocalOrders,
  requestQuote,
  requestResetLocal,
  resetLocalPassword,
  reviewSupabasePayment,
  saveCart,
  saveLocalOrder,
  saveUpiSettings,
  sendOrderNotification,
  signInWithGoogle,
  signUpLocal,
  submitSupabaseUtr,
  supabase,
  updateLocalPerson,
  updateSupabaseStage,
  upsertSupabaseMaterial,
  deleteSupabaseMaterial,
  verifyLocalOtp,
  hashPassword,
  uid,
} from './store';

export interface CheckoutDetails {
  name: string;
  email: string;
  phone: string;
  address: string;
  city: string;
  pincode: string;
  notes: string;
}

interface StoreValue {
  ready: boolean;
  loading: boolean;
  googleLogin: () => Promise<void>;
  mode: 'supabase' | 'local';
  user: Profile | null;
  materials: Material[];
  orders: Order[];
  cart: CartLine[];
  cartCount: number;
  cartSubtotal: number;
  cartLines: { line: CartLine; material: Material; unitLabel: string; unitPrice: number; lineTotal: number }[];
  addToCart: (materialId: string, unit: UnitKey, qty: number) => void;
  setLineQty: (materialId: string, unit: UnitKey, qty: number) => void;
  removeLine: (materialId: string, unit: UnitKey) => void;
  clearCart: () => void;
  signup: (input: { name: string; email: string; phone: string; password: string }) => Promise<SignupResult>;
  verifyOtp: (email: string, code: string) => Promise<void>;
  resendOtp: (email: string) => Promise<void>;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  requestPasswordReset: (email: string) => Promise<{ devLink?: string }>;
  resetPassword: (email: string, token: string, password: string) => Promise<void>;
  updatePassword: (password: string) => Promise<void>;
  placeOrder: (details: CheckoutDetails) => Promise<Order>;
  updateStage: (
    orderId: string,
    stage: DeliveryStage,
    patch: { vehicle_no: string; driver_name: string; driver_phone: string; note: string },
  ) => Promise<void>;
  saveMaterial: (material: Material) => Promise<void>;
  removeMaterial: (id: string) => Promise<void>;
  reloadOrders: () => void;
  quote: (lines: CartLine[]) => Promise<QuoteResult>;
  findOrder: (code: string) => Order | undefined;
  people: Profile[];
  peopleError: string;
  upi: typeof DEFAULT_UPI;
  submitUtr: (orderId: string, utr: string, note: string) => Promise<void>;
  reviewPayment: (orderId: string, paymentId: string, status: 'verified' | 'rejected', note: string) => Promise<void>;
  cancelOrder: (orderId: string, reason: string) => Promise<void>;
  archiveMonth: (ids: string[]) => Promise<void>;
  createPerson: (input: { role: 'staff' | 'customer'; name: string; email: string; phone: string; password: string }) => Promise<void>;
  updatePerson: (id: string, patch: { name?: string; phone?: string; active?: boolean; role?: Role }) => Promise<void>;
  removePerson: (id: string) => Promise<void>;
  saveUpi: (next: typeof DEFAULT_UPI) => Promise<void>;
  reloadPeople: () => void;
}

const StoreContext = createContext<StoreValue | null>(null);

const round2 = (n: number) => Math.round(n * 100) / 100;

export function StoreProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState<Profile | null>(null);
  const [materials, setMaterials] = useState<Material[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [cart, setCart] = useState<CartLine[]>([]);
  const [people, setPeople] = useState<Profile[]>([]);
  const [peopleError, setPeopleError] = useState('');
  const [upi, setUpi] = useState(DEFAULT_UPI);
  const [tick, setTick] = useState(0);
  const userRef = useRef<Profile | null>(null);
  userRef.current = user;

  const hydrateProfile = useCallback(async (id: string, fallbackEmail: string, meta?: Record<string, unknown>) => {
    if (!supabase) return;
    const { data } = await supabase.from('profiles').select('*').eq('id', id).maybeSingle();
    if (data) {
      setUser({
        id: String(data.id),
        email: String(data.email),
        name: String(data.name ?? ''),
        phone: String(data.phone ?? ''),
        role: data.role === 'owner' ? 'owner' : data.role === 'staff' ? 'staff' : 'customer',
        created_at: String(data.created_at),
      });
      return;
    }
    const profile: Profile = {
      id,
      email: fallbackEmail,
      name: String(meta?.name ?? ''),
      phone: String(meta?.phone ?? ''),
      role: 'customer',
      created_at: new Date().toISOString(),
    };
    await supabase.from('profiles').upsert({
      id,
      email: profile.email,
      name: profile.name,
      phone: profile.phone,
      role: 'customer',
    });
    setUser(profile);
  }, []);

  /* boot */
  useEffect(() => {
    let alive = true;
    (async () => {
      if (isSupabaseMode && supabase) {
        const mats = await fetchSupabaseMaterials();
        if (alive) setMaterials(mats);
        const { data } = await supabase.auth.getSession();
        if (data.session?.user) {
          await hydrateProfile(
            data.session.user.id,
            data.session.user.email ?? '',
            (data.session.user.user_metadata ?? {}) as Record<string, unknown>,
          );
        }
      } else {
        if (alive) {
          setMaterials(loadMaterials());
          setUser(loadLocalSession());
        }
      }
      if (alive) {
        setCart(loadCart());
        setReady(true);
        setLoading(false);
      }
    })();
    return () => {
      alive = false;
    };
  }, [hydrateProfile]);

  /* supabase auth listener */
  useEffect(() => {
    if (!isSupabaseMode || !supabase) return;
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!session?.user) {
        setUser(null);
        return;
      }
      void hydrateProfile(session.user.id, session.user.email ?? '', (session.user.user_metadata ?? {}) as Record<string, unknown>);
    });
    return () => data.subscription.unsubscribe();
  }, [hydrateProfile]);

  /* load orders */
  useEffect(() => {
    if (!ready) return;
    let alive = true;
    if (isSupabaseMode && supabase) {
      if (!user) {
        setOrders([]);
        return;
      }
      setLoading(true);
      fetchSupabaseOrders(user)
        .then((rows) => {
          if (alive) setOrders(rows);
        })
        .catch(() => {
          if (alive) setOrders([]);
        })
        .finally(() => {
          if (alive) setLoading(false);
        });
    } else {
      const all = loadLocalOrders().map((o) => ({
        ...o,
        payment_status: o.payment_status ?? 'unpaid',
        cancelled_at: o.cancelled_at ?? null,
        cancel_reason: o.cancel_reason ?? '',
        archived_at: o.archived_at ?? null,
        events: o.events ?? [],
        payment: o.payment ?? null,
      }));
      setOrders(
        user
          ? user.role === 'customer'
            ? all.filter((o) => o.user_id === user.id || o.email.toLowerCase() === user.email.toLowerCase())
            : all
          : [],
      );
    }
    return () => {
      alive = false;
    };
  }, [ready, user, tick]);

  /* realtime + peer sync */
  useEffect(() => {
    if (!ready) return;
    const client = supabase;
    if (isSupabaseMode && client && user) {
      const channel = client
        .channel('tlc-live-orders')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'orders' }, () => setTick((t) => t + 1))
        .on('postgres_changes', { event: '*', schema: 'public', table: 'delivery_logs' }, () => setTick((t) => t + 1))
        .on('postgres_changes', { event: '*', schema: 'public', table: 'payments' }, () => setTick((t) => t + 1))
        .on('postgres_changes', { event: '*', schema: 'public', table: 'order_events' }, () => setTick((t) => t + 1))
        .subscribe((status) => {
          // Refresh again whenever the live link reconnects after sleep or signal loss.
          if (status === 'SUBSCRIBED') setTick((t) => t + 1);
        });
      return () => {
        void client.removeChannel(channel);
      };
    }
    if (!isSupabaseMode) {
      return onPeerSync(() => {
        setMaterials(loadMaterials());
        setTick((t) => t + 1);
      });
    }
    return;
  }, [ready, user]);

  /* Phones sleep and drop the live link. Poll while visible and refresh on return. */
  useEffect(() => {
    if (!ready || !user) return;
    const refresh = () => setTick((t) => t + 1);
    const onVisible = () => {
      if (document.visibilityState === 'visible') refresh();
    };
    window.addEventListener('focus', refresh);
    window.addEventListener('online', refresh);
    document.addEventListener('visibilitychange', onVisible);
    const team = user.role !== 'customer';
    const id = window.setInterval(() => {
      if (document.visibilityState === 'visible') refresh();
    }, team ? 10000 : 30000);
    return () => {
      window.removeEventListener('focus', refresh);
      window.removeEventListener('online', refresh);
      document.removeEventListener('visibilitychange', onVisible);
      window.clearInterval(id);
    };
  }, [ready, user?.id, user?.role]);

  const cartLines = useMemo(() => {
    return cart
      .map((line) => {
        const material = materials.find((m) => m.id === line.materialId);
        if (!material) return null;
        const unit = material.units.find((u) => u.key === line.unit) ?? material.units[0];
        const unitPrice = round2(material.price * unit.factor);
        return {
          line: { ...line, unit: unit.key },
          material,
          unitLabel: unit.label,
          unitPrice,
          lineTotal: round2(unitPrice * line.qty),
        };
      })
      .filter((v): v is NonNullable<typeof v> => Boolean(v));
  }, [cart, materials]);

  const cartSubtotal = useMemo(() => round2(cartLines.reduce((sum, l) => sum + l.lineTotal, 0)), [cartLines]);
  const cartCount = useMemo(() => cartLines.reduce((sum, l) => sum + l.line.qty, 0), [cartLines]);

  const persistCart = useCallback((next: CartLine[]) => {
    setCart(next);
    saveCart(next);
  }, []);

  const addToCart = useCallback(
    (materialId: string, unit: UnitKey, qty: number) => {
      const amount = Math.max(1, Math.round(qty * 100) / 100);
      setCart((prev) => {
        const existing = prev.find((l) => l.materialId === materialId && l.unit === unit);
        const next = existing
          ? prev.map((l) => (l === existing ? { ...l, qty: round2(l.qty + amount) } : l))
          : [...prev, { materialId, unit, qty: amount }];
        saveCart(next);
        return next;
      });
    },
    [],
  );

  const setLineQty = useCallback(
    (materialId: string, unit: UnitKey, qty: number) => {
      if (qty <= 0) {
        setCart((prev) => {
          const next = prev.filter((l) => !(l.materialId === materialId && l.unit === unit));
          saveCart(next);
          return next;
        });
        return;
      }
      setCart((prev) => {
        const next = prev.map((l) =>
          l.materialId === materialId && l.unit === unit ? { ...l, qty: round2(qty) } : l,
        );
        saveCart(next);
        return next;
      });
    },
    [],
  );

  const removeLine = useCallback((materialId: string, unit: UnitKey) => {
    setCart((prev) => {
      const next = prev.filter((l) => !(l.materialId === materialId && l.unit === unit));
      saveCart(next);
      return next;
    });
  }, []);

  const clearCart = useCallback(() => persistCart([]), [persistCart]);

  const quote = useCallback(
    async (lines: CartLine[]) => requestQuote(materials, lines),
    [materials],
  );

  const signup = useCallback(
    async (input: { name: string; email: string; phone: string; password: string }) => {
      if (isSupabaseMode && supabase) {
        const { data, error } = await supabase.auth.signUp({
          email: input.email.trim().toLowerCase(),
          password: input.password,
          options: {
            data: { name: input.name.trim(), phone: input.phone.trim() },
            emailRedirectTo: `${window.location.origin}/`,
          },
        });
        if (error) throw new Error(error.message);
        if (data.user && data.session) {
          await hydrateProfile(data.user.id, data.user.email ?? input.email, { name: input.name, phone: input.phone });
        }
        return { needsOtp: !data.session } as SignupResult;
      }
      return signUpLocal(input);
    },
    [hydrateProfile],
  );

  const verifyOtp = useCallback(
    async (email: string, code: string) => {
      if (isSupabaseMode && supabase) {
        const { data, error } = await supabase.auth.verifyOtp({ email, token: code, type: 'signup' });
        if (error) throw new Error(error.message);
        if (data.user) {
          await hydrateProfile(
            data.user.id,
            data.user.email ?? email,
            (data.user.user_metadata ?? {}) as Record<string, unknown>,
          );
        }
        return;
      }
      const profile = await verifyLocalOtp(email, code);
      setUser(profile);
      setTick((t) => t + 1);
    },
    [hydrateProfile],
  );

  const resendOtp = useCallback(async (email: string) => {
    if (isSupabaseMode && supabase) {
      const { error } = await supabase.auth.resend({ type: 'signup', email: email.trim().toLowerCase() });
      if (error) throw new Error(error.message);
      return;
    }
    throw new Error('Preview mode does not send email. Restart the sign up to get a new code.');
  }, []);

  const login = useCallback(
    async (email: string, password: string) => {
      if (isSupabaseMode && supabase) {
        const { data, error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
        if (error) throw new Error(error.message);
        if (data.user) {
          await hydrateProfile(
            data.user.id,
            data.user.email ?? email,
            (data.user.user_metadata ?? {}) as Record<string, unknown>,
          );
        }
        return;
      }
      const profile =
        email.trim().toLowerCase() === OWNER_EMAIL
          ? await ownerLogin(email, password)
          : await loginLocal(email, password);
      setUser(profile);
      setTick((t) => t + 1);
    },
    [hydrateProfile],
  );

  const logout = useCallback(async () => {
    if (isSupabaseMode && supabase) await supabase.auth.signOut();
    logoutLocal();
    setUser(null);
    setOrders([]);
  }, []);

  const requestPasswordReset = useCallback(async (email: string) => {
    if (isSupabaseMode && supabase) {
      const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
        redirectTo: `${window.location.origin}/reset-password`,
      });
      if (error) throw new Error(error.message);
      return {};
    }
    return requestResetLocal(email);
  }, []);

  const resetPassword = useCallback(async (email: string, token: string, password: string) => {
    if (isSupabaseMode && supabase) {
      const { error } = await supabase.auth.updateUser({ password });
      if (error) throw new Error(error.message);
      return;
    }
    await resetLocalPassword(email, token, password);
  }, []);

  const updatePassword = useCallback(async (password: string) => {
    if (isSupabaseMode && supabase) {
      const { error } = await supabase.auth.updateUser({ password });
      if (error) throw new Error(error.message);
      return;
    }
    throw new Error('Password change is only available with a connected account.');
  }, []);

  const placeOrder = useCallback(
    async (details: CheckoutDetails) => {
      const current = userRef.current;
      if (!current) throw new Error('Sign in to place an order.');
      if (cart.length === 0) throw new Error('Your cart is empty.');

      const q = await requestQuote(materials, cart);
      if (q.items.length === 0) throw new Error('The items in your cart are no longer available.');

      const code = makeOrderCode();
      if (isSupabaseMode && supabase) {
        const order = await insertSupabaseOrder(current, details, q, code);
        setTick((t) => t + 1);
        clearCart();
        void sendOrderNotification({
          to: details.email,
          customerName: details.name,
          orderCode: code,
          status: 'waiting',
          total: q.total,
          kind: 'confirmation',
        });
        return order;
      }

      const now = new Date().toISOString();
      const order: Order = {
        id: uid(),
        code,
        user_id: current.id,
        customer_name: details.name,
        email: details.email,
        phone: details.phone,
        address: details.address,
        city: details.city,
        pincode: details.pincode,
        notes: details.notes,
        items: q.items.map((i) => ({ ...i, id: uid() })),
        subtotal: q.subtotal,
        gst: q.gst,
        delivery: q.delivery,
        total: q.total,
        status: 'waiting',
        payment_status: 'unpaid',
        cancelled_at: null,
        cancel_reason: '',
        archived_at: null,
        events: [],
        payment: null,
        vehicle_no: '',
        driver_name: '',
        driver_phone: '',
        created_at: now,
        updated_at: now,
        logs: [
          {
            id: uid(),
            order_id: '',
            stage: 'waiting',
            note: 'Order confirmed and queued at TLC Yard, Panipat.',
            vehicle_no: '',
            created_at: now,
          },
        ],
      };
      order.logs[0].order_id = order.id;
      saveLocalOrder(order);
      setTick((t) => t + 1);
      clearCart();
      void sendOrderNotification({
        to: details.email,
        customerName: details.name,
        orderCode: code,
        status: 'waiting',
        total: q.total,
        kind: 'confirmation',
      });
      return order;
    },
    [cart, clearCart, materials],
  );

  const updateStage = useCallback(
    async (
      orderId: string,
      stage: DeliveryStage,
      patch: { vehicle_no: string; driver_name: string; driver_phone: string; note: string },
    ) => {
      const actor = userRef.current;
      if (!actor || actor.role === 'customer') throw new Error('Yard team access required.');
      const existing = orders.find((o) => o.id === orderId);

      if (needsPayment(stage) && (existing?.payment_status ?? 'unpaid') !== 'verified') {
        throw new Error('Verify the payment before the order is dispatched.');
      }

      if (isSupabaseMode && supabase) {
        if (!existing) throw new Error('Order not found.');
        await updateSupabaseStage(existing, stage, patch);
        setTick((t) => t + 1);
        void sendOrderNotification({
          to: existing.email,
          customerName: existing.customer_name,
          orderCode: existing.code,
          status: stage,
          total: existing.total,
          vehicleNo: patch.vehicle_no,
          note: patch.note,
          kind: 'milestone',
        });
        return;
      }

      const all = loadLocalOrders();
      const index = all.findIndex((o) => o.id === orderId);
      if (index < 0) throw new Error('Order not found.');
      const now = new Date().toISOString();
      const log = {
        id: uid(),
        order_id: orderId,
        stage,
        note: patch.note,
        vehicle_no: patch.vehicle_no,
        created_at: now,
      };
      const event: OrderEvent = {
        id: uid(),
        order_id: orderId,
        actor_id: actor.id,
        actor_name: actor.name || actor.email,
        actor_role: actor.role,
        kind: 'status' as EventKind,
        from_value: all[index].status,
        to_value: stage,
        note: patch.note,
        created_at: now,
      };
      const updated: Order = {
        ...all[index],
        status: stage,
        vehicle_no: patch.vehicle_no,
        driver_name: patch.driver_name,
        driver_phone: patch.driver_phone,
        updated_at: now,
        logs: [...all[index].logs, log],
        events: [...(all[index].events ?? []), event],
      };
      all[index] = updated;
      persistLocalOrders(all);
      setOrders(all);
      void sendOrderNotification({
        to: updated.email,
        customerName: updated.customer_name,
        orderCode: updated.code,
        status: stage,
        total: updated.total,
        vehicleNo: patch.vehicle_no,
        note: patch.note,
        kind: 'milestone',
      });
    },
    [orders],
  );

  const saveMaterial = useCallback(
    async (material: Material) => {
      const actor = userRef.current;
      if (!actor || actor.role === 'customer') throw new Error('Yard team access required.');
      if (isSupabaseMode && supabase) {
        await upsertSupabaseMaterial(material);
        setMaterials(await fetchSupabaseMaterials());
        return;
      }
      const current = loadMaterials();
      const exists = current.some((m) => m.id === material.id);
      const next = exists ? current.map((m) => (m.id === material.id ? material : m)) : [...current, material];
      persistLocalMaterials(next);
      setMaterials(next);
    },
    [],
  );

  const removeMaterial = useCallback(async (id: string) => {
    const actor = userRef.current;
    if (!actor || actor.role === 'customer') throw new Error('Yard team access required.');
    if (isSupabaseMode && supabase) {
      await deleteSupabaseMaterial(id);
      setMaterials(await fetchSupabaseMaterials());
      return;
    }
    const next = loadMaterials().filter((m) => m.id !== id);
    persistLocalMaterials(next);
    setMaterials(next);
  }, []);

  const reloadOrders = useCallback(() => setTick((t) => t + 1), []);

  /* ─────────────── payments, cancellation and audit ─────────────── */

  const stampEvent = useCallback(
    (order: Order, kind: EventKind, fromValue: string, toValue: string, note: string): OrderEvent => {
      const actor = userRef.current;
      return {
        id: uid(),
        order_id: order.id,
        actor_id: actor?.id ?? '',
        actor_name: actor ? actor.name || actor.email : 'Guest',
        actor_role: actor?.role ?? 'system',
        kind,
        from_value: fromValue,
        to_value: toValue,
        note,
        created_at: new Date().toISOString(),
      };
    },
    [],
  );

  const localEdit = useCallback(
    (orderId: string, edit: (order: Order) => Order) => {
      const all = loadLocalOrders();
      const index = all.findIndex((o) => o.id === orderId);
      if (index < 0) throw new Error('Order not found.');
      all[index] = edit(all[index]);
      persistLocalOrders(all);
      const actor = userRef.current;
      setOrders(actor && actor.role !== 'customer' ? all : all.filter((o) => o.user_id === actor?.id));
    },
    [],
  );

  const submitUtr = useCallback(
    async (orderId: string, utr: string, note: string) => {
      const reference = utr.replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
      if (reference.length < 6) throw new Error('Enter the UPI reference (UTR) from your payment app.');
      const order = orders.find((o) => o.id === orderId);
      if (!order) throw new Error('Order not found.');

      if (isSupabaseMode && supabase) {
        await submitSupabaseUtr(order, reference, note);
        setTick((t) => t + 1);
        return;
      }
      localEdit(orderId, (current) => {
        const now = new Date().toISOString();
        return {
          ...current,
          payment_status: 'submitted',
          payment: {
            id: current.payment?.id ?? uid(),
            order_id: current.id,
            amount: current.total,
            method: 'upi',
            upi_id: upi.upi_id,
            utr: reference,
            status: 'submitted',
            payer_note: note.trim(),
            reviewer_note: '',
            submitted_at: now,
            verified_at: null,
            verified_by_name: '',
          },
          events: [...(current.events ?? []), stampEvent(current, 'payment', current.payment_status, 'submitted', `UPI reference ${reference}`)],
        };
      });
    },
    [localEdit, orders, stampEvent, upi.upi_id],
  );

  const reviewPayment = useCallback(
    async (orderId: string, paymentId: string, status: 'verified' | 'rejected', note: string) => {
      const actor = userRef.current;
      if (!actor || actor.role === 'customer') throw new Error('Yard team access required.');
      const order = orders.find((o) => o.id === orderId);
      if (!order) throw new Error('Order not found.');

      if (isSupabaseMode && supabase) {
        await reviewSupabasePayment(order, paymentId, status, note);
        setTick((t) => t + 1);
        return;
      }
      localEdit(orderId, (current) => {
        const now = new Date().toISOString();
        return {
          ...current,
          payment_status: status,
          payment: current.payment
            ? {
                ...current.payment,
                status,
                reviewer_note: note.trim(),
                verified_at: now,
                verified_by_name: status === 'verified' ? actor.name || actor.email : '',
              }
            : null,
          events: [...(current.events ?? []), stampEvent(current, 'payment', current.payment_status, status, note.trim())],
        };
      });
    },
    [localEdit, orders, stampEvent],
  );

  const cancelOrder = useCallback(
    async (orderId: string, reason: string) => {
      const actor = userRef.current;
      if (!actor || actor.role === 'customer') throw new Error('Yard team access required.');
      const order = orders.find((o) => o.id === orderId);
      if (!order) throw new Error('Order not found.');
      if (order.status === 'reached') throw new Error('A delivered order cannot be cancelled.');

      if (isSupabaseMode && supabase) {
        await cancelSupabaseOrder(order, reason);
        setTick((t) => t + 1);
        return;
      }
      localEdit(orderId, (current) => {
        const now = new Date().toISOString();
        return {
          ...current,
          status: 'cancelled' as DeliveryStage,
          cancelled_at: now,
          cancel_reason: reason.trim(),
          updated_at: now,
          events: [...(current.events ?? []), stampEvent(current, 'cancel', current.status, 'cancelled', reason.trim())],
        };
      });
    },
    [localEdit, orders, stampEvent],
  );

  const archiveMonth = useCallback(
    async (ids: string[]) => {
      const actor = userRef.current;
      if (actor?.role !== 'owner') throw new Error('Owner access required.');
      if (ids.length === 0) return;
      if (isSupabaseMode && supabase) {
        await archiveSupabaseOrders(ids);
        setTick((t) => t + 1);
        return;
      }
      const all = loadLocalOrders();
      const now = new Date().toISOString();
      const next = all.map((o) => (ids.includes(o.id) ? { ...o, archived_at: now } : o));
      persistLocalOrders(next);
      setOrders(next);
    },
    [],
  );

  /* ─────────────── people (owner console) and UPI settings ─────────────── */

  const loadPeople = useCallback(async () => {
    const actor = userRef.current;
    if (!actor || actor.role === 'customer') {
      setPeople([]);
      return;
    }
    if (isSupabaseMode && supabase) {
      try {
        if (actor.role === 'owner') {
          setPeople(await fetchSupabasePeople());
        } else {
          // Staff read customer rows under RLS; they never see billing details.
          const { data, error } = await supabase
            .from('profiles')
            .select('id, email, name, phone, role, active, created_at')
            .order('created_at', { ascending: true });
          if (error) throw new Error(error.message);
          setPeople((data ?? []) as Profile[]);
        }
        setPeopleError('');
      } catch (error) {
        setPeople([]);
        setPeopleError(error instanceof Error ? error.message : 'Could not load accounts.');
      }
      return;
    }
    setPeople(loadLocalPeople());
    setPeopleError('');
  }, []);

  useEffect(() => {
    if (!ready) return;
    void loadPeople();
  }, [ready, user?.id, user?.role, tick, loadPeople]);

  useEffect(() => {
    if (!ready) return;
    let alive = true;
    if (isSupabaseMode && supabase && user) {
      fetchSupabaseSettings()
        .then((result) => {
          if (alive) setUpi(result.upi);
        })
        .catch(() => undefined);
    } else {
      setUpi(loadLocalSettings());
    }
    return () => {
      alive = false;
    };
  }, [ready, user?.id]);

  const createPerson = useCallback(
    async (input: { role: 'staff' | 'customer'; name: string; email: string; phone: string; password: string }) => {
      if (userRef.current?.role !== 'owner') throw new Error('Owner access required.');
      if (isSupabaseMode && supabase) {
        await createSupabaseAccount(input);
      } else {
        await createLocalAccount(input);
      }
      await loadPeople();
    },
    [loadPeople],
  );

  const staffUpdatePerson = useCallback(
    async (id: string, patch: { name?: string; phone?: string; active?: boolean; role?: Role }) => {
      const actor = userRef.current;
      if (!actor || actor.role === 'customer') throw new Error('Yard team access required.');
      if (actor.role === 'staff') {
        const contact = { name: patch.name, phone: patch.phone };
        if (isSupabaseMode && supabase) {
          const { error } = await supabase.from('profiles').update(contact).eq('id', id);
          if (error) throw new Error(error.message);
        } else {
          updateLocalPerson(id, contact);
        }
        await loadPeople();
        return;
      }
      if (isSupabaseMode && supabase) await patchSupabaseAccount(id, patch);
      else updateLocalPerson(id, patch);
      await loadPeople();
    },
    [loadPeople],
  );

  const removePerson = useCallback(
    async (id: string) => {
      const actor = userRef.current;
      if (!actor || actor.role === 'customer') throw new Error('Yard team access required.');
      if (actor.role === 'staff') {
        // Staff may not add accounts, but may remove a customer record.
        if (isSupabaseMode && supabase) throw new Error('Only the owner removes accounts on the live database.');
        deleteLocalPerson(id);
        await loadPeople();
        setTick((t) => t + 1);
        return;
      }
      if (isSupabaseMode && supabase) await deleteSupabaseAccount(id);
      else deleteLocalPerson(id);
      await loadPeople();
      setTick((t) => t + 1);
    },
    [loadPeople],
  );

  const saveUpi = useCallback(async (next: typeof DEFAULT_UPI) => {
    if (userRef.current?.role !== 'owner') throw new Error('Owner access required.');
    await saveUpiSettings(next);
    setUpi(next);
  }, []);

  const findOrder = useCallback(
    (code: string) => orders.find((o) => o.code.toLowerCase() === code.trim().toLowerCase()),
    [orders],
  );

  /* Keep local bookings visible even after a page refresh or a storage change. */
  useEffect(() => {
    if (!isSupabaseMode) {
      const mats = loadMaterials();
      setMaterials((prev) => (prev.length ? prev : mats));
    }
  }, []);

  const googleLogin = useCallback(async () => {
    await signInWithGoogle();
  }, []);

  const value: StoreValue = {
    ready,
    loading,
    googleLogin,
    mode: isSupabaseMode ? 'supabase' : 'local',
    user,
    materials,
    orders,
    cart,
    cartCount,
    cartSubtotal,
    cartLines,
    addToCart,
    setLineQty,
    removeLine,
    clearCart,
    signup,
    verifyOtp,
    resendOtp,
    login,
    logout,
    requestPasswordReset,
    resetPassword,
    updatePassword,
    placeOrder,
    updateStage,
    saveMaterial,
    removeMaterial,
    reloadOrders,
    quote,
    findOrder,
    people,
    peopleError,
    upi,
    submitUtr,
    reviewPayment,
    cancelOrder,
    archiveMonth,
    createPerson,
    updatePerson: staffUpdatePerson,
    removePerson,
    saveUpi,
    reloadPeople: () => void loadPeople(),
  };

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore(): StoreValue {
  const context = useContext(StoreContext);
  if (!context) throw new Error('useStore must be used inside StoreProvider');
  return context;
}

export { hashPassword };
