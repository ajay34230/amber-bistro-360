export type Category = 'Starters' | 'Mains' | 'Desserts' | 'Drinks';

export interface MenuItem {
  id: string;
  name: string;
  description: string;
  price: number; // INR, whole rupees for demo; real build uses paise
  category: Category;
  veg: boolean;
}

export const MENU: MenuItem[] = [
  { id: 'pizza', name: 'Margherita pizza', description: 'Tomato, mozzarella, basil.', price: 299, category: 'Mains', veg: true },
  { id: 'burger', name: 'Veg burger', description: 'Patty, cheese, lettuce.', price: 249, category: 'Mains', veg: true },
  { id: 'paneer', name: 'Paneer tikka bowl', description: 'Grilled paneer, onion, capsicum.', price: 279, category: 'Mains', veg: true },
  { id: 'biryani', name: 'Veg biryani', description: 'Basmati rice, vegetables, herbs.', price: 320, category: 'Mains', veg: true },
  { id: 'dosa', name: 'Masala dosa', description: 'Crisp dosa, potato masala, chutney.', price: 180, category: 'Mains', veg: true },
  { id: 'pasta', name: 'Pasta alfredo', description: 'Creamy sauce, basil.', price: 310, category: 'Mains', veg: true },
  { id: 'cake', name: 'Chocolate cake slice', description: 'Layered cake, icing.', price: 150, category: 'Desserts', veg: true },
  { id: 'coffee', name: 'Cold coffee', description: 'Iced coffee.', price: 140, category: 'Drinks', veg: true },
];

export const RESTAURANT = {
  name: 'Amber Bistro',
  hours: '11:00 to 23:00 daily (demo)',
  currency: 'INR',
  taxPercent: 5, // demo config; editable in admin later
  demo: true,
};
