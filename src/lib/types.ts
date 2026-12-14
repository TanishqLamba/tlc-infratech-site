export type Role = 'customer' | 'staff' | 'owner';

export type DeliveryStage =
  | 'waiting'
  | 'loading'
  | 'dispatching'
  | 'dispatched'
  | 'on_the_way'
  | 'reached';

export type PaymentStatus = 'unpaid' | 'submitted' | 'verified' | 'rejected';

/** A delivery stage, or a cancelled order. */
export type OrderStatus = DeliveryStage | 'cancelled';

export type UnitKey = 'bag' | 'ton' | 'kg' | 'cft' | 'piece' | 'thousand' | 'pallet' | 'box' | 'sqft' | 'litre' | 'bucket';

export interface UnitOption {
  key: UnitKey;
  label: string;
  /** How many base units one of this unit contains. */
  factor: number;
}

export interface Material {
  id: string;
  name: string;
  brand: string;
  category: 'core' | 'bulk';
  grade: string;
  description: string;
  specs: { label: string; value: string }[];
  /** Price in INR for one base unit. */
  price: number;
  base_unit: UnitKey;
  units: UnitOption[];
  stock: number;
  image: string;
  min_qty: number;
  positions?: { name: string; detail: string }[];
}

export interface Profile {
  id: string;
  email: string;
  name: string;
  phone: string;
  role: Role;
  created_at: string;
  active?: boolean;
}

export interface CartLine {
  materialId: string;
  unit: UnitKey;
  qty: number;
}

export interface OrderItem {
  id: string;
  material_id: string;
  name: string;
  unit: UnitKey;
  qty: number;
  unit_price: number;
  line_total: number;
}

export interface DeliveryLog {
  id: string;
  order_id: string;
  stage: DeliveryStage;
  note: string;
  vehicle_no: string;
  created_at: string;
}

export interface Payment {
  id: string;
  order_id: string;
  amount: number;
  method: 'upi' | 'bank' | 'cash';
  upi_id: string;
  utr: string;
  status: 'submitted' | 'verified' | 'rejected';
  payer_note: string;
  reviewer_note: string;
  submitted_at: string;
  verified_at: string | null;
  verified_by_name: string;
}

export type EventKind = 'created' | 'status' | 'payment' | 'vehicle' | 'cancel' | 'note' | 'archive';

export interface OrderEvent {
  id: string;
  order_id: string;
  actor_id: string;
  actor_name: string;
  actor_role: Role | 'system';
  kind: EventKind;
  from_value: string;
  to_value: string;
  note: string;
  created_at: string;
}

export interface Order {
  id: string;
  code: string;
  user_id: string;
  customer_name: string;
  email: string;
  phone: string;
  address: string;
  city: string;
  pincode: string;
  notes: string;
  items: OrderItem[];
  subtotal: number;
  gst: number;
  delivery: number;
  total: number;
  status: OrderStatus;
  payment_status: PaymentStatus;
  cancelled_at: string | null;
  cancel_reason: string;
  archived_at: string | null;
  vehicle_no: string;
  driver_name: string;
  driver_phone: string;
  created_at: string;
  updated_at: string;
  logs: DeliveryLog[];
  events: OrderEvent[];
  payment: Payment | null;
}

export interface StageMeta {
  key: DeliveryStage;
  label: string;
  detail: string;
}

export const STAGES: StageMeta[] = [
  { key: 'waiting', label: 'Waiting', detail: 'Order confirmed and queued at TLC INFRATECH.' },
  { key: 'loading', label: 'Loading the Material', detail: 'Loading at TLC Yard · weighing bridge in progress.' },
  { key: 'dispatching', label: 'Dispatching', detail: 'Gate pass and tax invoice generated.' },
  { key: 'dispatched', label: 'Dispatched', detail: 'Vehicle departed TLC Yard.' },
  { key: 'on_the_way', label: 'On the Way', detail: 'In transit to your construction site.' },
  { key: 'reached', label: 'Reached', detail: 'Delivered and unloaded at site.' },
];

export const stageIndex = (stage: OrderStatus): number => Math.max(0, STAGES.findIndex((s) => s.key === stage));

const CANCELLED_META: StageMeta = {
  key: 'waiting',
  label: 'Cancelled',
  detail: 'This order was cancelled by the yard.',
};

export const stageMeta = (stage: OrderStatus): StageMeta => (stage === 'cancelled' ? CANCELLED_META : STAGES[stageIndex(stage)]);

export const isCancelled = (order: Order): boolean => order.status === 'cancelled';

export const PAYMENT_LABEL: Record<PaymentStatus, string> = {
  unpaid: 'Payment pending',
  submitted: 'Payment under check',
  verified: 'Payment verified',
  rejected: 'Payment rejected',
};

/** The yard may not dispatch until the money is verified. */
export const needsPayment = (status: OrderStatus): boolean =>
  status === 'dispatched' || status === 'on_the_way' || status === 'reached';
