// Route map (B03). Single source of truth for the router and for tests.
// Screen IDs match the master prompt (P01–P21 customer, A01–A28 staff).
export type Access = 'public' | 'guest-token' | 'customer' | 'staff';

export interface RouteDef {
  id: string;
  path: string;
  title: string;
  access: Access;
  optional?: boolean;
  phase: string; // build phase that implements the screen
}

export const ROUTES: RouteDef[] = [
  { id: 'P01', path: '/', title: 'Home', access: 'public', phase: 'D07' },
  { id: 'P02', path: '/explore', title: 'Explore 360', access: 'public', phase: 'D13-D20' },
  { id: 'P03', path: '/menu', title: 'Menu', access: 'public', phase: 'D09' },
  { id: 'P04', path: '/menu/:slug', title: 'Item details', access: 'public', phase: 'D10' },
  { id: 'P07', path: '/cart', title: 'Cart', access: 'public', phase: 'D11' },
  { id: 'P08', path: '/checkout', title: 'Checkout', access: 'public', phase: 'D31' },
  { id: 'P09', path: '/reserve', title: 'Reserve a table', access: 'public', phase: 'D37' },
  { id: 'P10', path: '/orders/:publicRef', title: 'Order tracking', access: 'guest-token', phase: 'D35' },
  { id: 'P11', path: '/my-orders', title: 'My orders', access: 'customer', phase: 'D55' },
  { id: 'P12', path: '/account', title: 'Account', access: 'customer', phase: 'D55' },
  { id: 'P13', path: '/my-reservations', title: 'My reservations', access: 'customer', phase: 'D38' },
  { id: 'P14', path: '/about', title: 'About', access: 'public', phase: 'D07' },
  { id: 'P15', path: '/contact', title: 'Contact', access: 'public', phase: 'D07' },
  { id: 'P16', path: '/events', title: 'Events and catering', access: 'public', optional: true, phase: 'D66' },
  { id: 'P17', path: '/offers', title: 'Offers', access: 'public', optional: true, phase: 'D64' },
  { id: 'P18', path: '/faq', title: 'FAQ and policies', access: 'public', phase: 'D07' },
  { id: 'P19', path: '/offline', title: 'Offline or error', access: 'public', phase: 'D04' },
  { id: 'P20', path: '/table/:token', title: 'Join table', access: 'guest-token', phase: 'D39' },
  { id: 'P21', path: '/settings', title: 'Accessibility settings', access: 'public', phase: 'D69' },
  { id: 'A01', path: '/staff/login', title: 'Staff login', access: 'public', phase: 'D03' },
  { id: 'A02', path: '/staff', title: 'Staff dashboard', access: 'staff', phase: 'D41' },
  { id: 'A03', path: '/staff/orders', title: 'Orders board', access: 'staff', phase: 'D42' },
  { id: 'A04', path: '/staff/orders/:id', title: 'Order detail', access: 'staff', phase: 'D43' },
  { id: 'A05', path: '/staff/kitchen', title: 'Kitchen display', access: 'staff', phase: 'D44' },
  { id: 'A06', path: '/staff/floor', title: 'Floor and sessions', access: 'staff', phase: 'D46' },
  { id: 'A07', path: '/staff/reservations', title: 'Reservations', access: 'staff', phase: 'D47' },
  { id: 'A08', path: '/staff/layout', title: 'Table layout editor', access: 'staff', phase: 'D48' },
  { id: 'A09', path: '/staff/menu', title: 'Menu manager', access: 'staff', phase: 'D49' },
  { id: 'A10', path: '/staff/menu/items/:id', title: 'Item editor', access: 'staff', phase: 'D50' },
  { id: 'A11', path: '/staff/modifiers', title: 'Modifier library', access: 'staff', phase: 'D51' },
  { id: 'A12', path: '/staff/availability', title: 'Availability and stock', access: 'staff', phase: 'D52' },
  { id: 'A13', path: '/staff/media', title: 'Asset and 3D studio', access: 'staff', phase: 'D53' },
  { id: 'A14', path: '/staff/payments', title: 'Payments and refunds', access: 'staff', phase: 'D54' },
  { id: 'A15', path: '/staff/customers', title: 'Customers', access: 'staff', phase: 'D56' },
  { id: 'A16', path: '/staff/offers', title: 'Offers', access: 'staff', optional: true, phase: 'D64' },
  { id: 'A17', path: '/staff/content', title: 'Content and settings', access: 'staff', phase: 'D57' },
  { id: 'A18', path: '/staff/fulfillment', title: 'Fulfillment', access: 'staff', phase: 'D58' },
  { id: 'A19', path: '/staff/inventory', title: 'Inventory', access: 'staff', optional: true, phase: 'D65' },
  { id: 'A20', path: '/staff/reports', title: 'Reports', access: 'staff', phase: 'D59' },
  { id: 'A21', path: '/staff/roles', title: 'Staff and roles', access: 'staff', phase: 'D60' },
  { id: 'A22', path: '/staff/inbox', title: 'Staff inbox', access: 'staff', phase: 'D61' },
  { id: 'A23', path: '/staff/settings', title: 'Settings and security', access: 'staff', phase: 'D63' },
  { id: 'A24', path: '/staff/events', title: 'Events and catering', access: 'staff', optional: true, phase: 'D66' },
  { id: 'A25', path: '/staff/reviews', title: 'Reviews', access: 'staff', optional: true, phase: 'D66' },
  { id: 'A26', path: '/staff/dispatch', title: 'Delivery dispatch', access: 'staff', optional: true, phase: 'D67' },
  { id: 'A27', path: '/staff/backup', title: 'Backup and maintenance', access: 'staff', phase: 'D63' },
  { id: 'A28', path: '/staff/help', title: 'Staff help', access: 'staff', phase: 'D76' },
];
