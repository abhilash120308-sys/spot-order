import { supabase, isSupabaseConfigured } from '../lib/supabase';

/**
 * Service providing high-level Supabase operations with automatic
 * graceful fallback if Supabase credentials are not configured yet.
 */
class SupabaseService {
  /**
   * Check if Supabase is currently ready and configured
   */
  isReady() {
    return isSupabaseConfigured() && supabase !== null;
  }

  /**
   * Fetch all menu items from Supabase database
   */
  async getMenuItems() {
    if (!this.isReady()) return null;

    try {
      const { data, error } = await supabase
        .from('menu_items')
        .select('*')
        .eq('is_available', true)
        .order('id', { ascending: true });

      if (error) {
        console.warn('[Supabase] Failed to fetch menu items:', error.message);
        return null;
      }

      if (!data || data.length === 0) return null;

      // Transform DB snake_case columns to frontend schema
      return data.map((item) => ({
        id: item.id,
        name: item.name,
        category: item.category,
        description: item.description,
        isVeg: item.is_veg,
        image: item.image_url,
        portions: Array.isArray(item.variants) ? item.variants : [],
        price: Array.isArray(item.variants) && item.variants[0] ? item.variants[0].price : 0,
        spiceLevel: item.category === 'dry_items' ? 'Fiery' : 'Medium',
        rating: 4.9,
        reviewsCount: 350,
        popular: true,
        prepTime: '15 min',
      }));
    } catch (err) {
      console.warn('[Supabase] Menu items query error:', err.message);
      return null;
    }
  }

  /**
   * Insert a new customer order into Supabase
   */
  async createOrder(orderPayload) {
    const orderId = 'RF-' + Math.floor(10000 + Math.random() * 90000);
    const placedTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

    const orderDetails = {
      orderId,
      ...orderPayload,
      totalPaid: orderPayload.grandTotal,
      placedAt: placedTime,
      estimatedTime: '25-30 mins',
      orderStatus: 'in_kitchen',
    };

    if (!this.isReady()) {
      return { success: true, order: orderDetails, source: 'local' };
    }

    try {
      const addressParts = [
        orderPayload.customer?.address,
        orderPayload.customer?.landmark,
        orderPayload.customer?.instructions ? `(Note: ${orderPayload.customer.instructions})` : ''
      ].filter(Boolean).join(', ');

      const orderRow = {
        id: orderId,
        customer_name: orderPayload.customer?.name || 'Customer',
        customer_phone: orderPayload.customer?.phone || '',
        delivery_address: addressParts || 'Dine-in / Pickup',
        items: orderPayload.items || [],
        subtotal: Number(orderPayload.subtotal) || 0,
        gst: Number(orderPayload.gst) || 0,
        total_amount: Number(orderPayload.grandTotal) || 0,
        payment_method: orderPayload.paymentMethod || 'upi',
        status: 'In Kitchen',
      };

      const userId = orderPayload.userId || orderPayload.user_id;
      if (userId && !userId.startsWith('usr-local-')) {
        orderRow.user_id = userId;
      }

      const { data, error } = await supabase
        .from('orders')
        .insert([orderRow])
        .select()
        .single();

      if (error) {
        console.warn('[Supabase] Order insert failed, using fallback:', error.message);
        return { success: true, order: orderDetails, source: 'fallback' };
      }

      return {
        success: true,
        order: {
          ...orderDetails,
          id: data.id,
        },
        source: 'supabase',
      };
    } catch (err) {
      console.warn('[Supabase] Order creation exception:', err.message);
      return { success: true, order: orderDetails, source: 'fallback' };
    }
  }

  /**
   * Save a table reservation booking into Supabase
   */
  async createReservation(reservationPayload) {
    const refCode = 'TBL-' + Math.floor(1000 + Math.random() * 9000);

    const confirmation = {
      refCode,
      ...reservationPayload,
      status: 'confirmed',
    };

    if (!this.isReady()) {
      return { success: true, reservation: confirmation, source: 'local' };
    }

    try {
      // Determine date in YYYY-MM-DD format
      let dateVal = reservationPayload.date;
      if (!dateVal || dateVal === 'Today') {
        dateVal = new Date().toISOString().split('T')[0];
      } else if (dateVal === 'Tomorrow') {
        const d = new Date();
        d.setDate(d.getDate() + 1);
        dateVal = d.toISOString().split('T')[0];
      }

      const notes = [
        reservationPayload.occasion,
        reservationPayload.specialRequest
      ].filter(Boolean).join(' • ');

      const reservationRow = {
        id: refCode,
        customer_name: reservationPayload.name || 'Guest',
        customer_phone: reservationPayload.phone || '',
        reservation_date: dateVal,
        time_slot: reservationPayload.time || '07:30 PM',
        guests: parseInt(reservationPayload.guests, 10) || 2,
        special_requests: notes || 'Standard Table',
        status: 'Confirmed',
      };

      const userId = reservationPayload.userId || reservationPayload.user_id;
      if (userId && !userId.startsWith('usr-local-')) {
        reservationRow.user_id = userId;
      }

      const { data, error } = await supabase
        .from('reservations')
        .insert([reservationRow])
        .select()
        .single();

      if (error) {
        console.warn('[Supabase] Reservation insert failed, using fallback:', error.message);
        return { success: true, reservation: confirmation, source: 'fallback' };
      }

      return {
        success: true,
        reservation: {
          ...confirmation,
          refCode: data.id,
        },
        source: 'supabase',
      };
    } catch (err) {
      console.warn('[Supabase] Reservation creation exception:', err.message);
      return { success: true, reservation: confirmation, source: 'fallback' };
    }
  }

  /**
   * Save a newsletter subscriber into Supabase
   */
  async addSubscriber(email) {
    if (!this.isReady()) return { success: true, source: 'local' };

    try {
      const { error } = await supabase
        .from('subscribers')
        .insert([{ email }])
        .select();

      if (error && error.code !== '23505') { // Ignore unique conflict
        console.warn('[Supabase] Subscriber insert failed:', error.message);
      }
      return { success: true };
    } catch (err) {
      console.warn('[Supabase] Subscriber exception:', err.message);
      return { success: true };
    }
  }

  /**
   * Fetch all orders for Admin Console
   */
  async getOrders() {
    if (!this.isReady()) return null;

    try {
      const { data, error } = await supabase
        .from('orders')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) {
        console.warn('[Supabase] Fetch orders failed:', error.message);
        return null;
      }

      if (!data) return [];

      return data.map((row) => {
        let normalizedStatus = 'in_kitchen';
        if (row.status === 'Out for Delivery') normalizedStatus = 'out_for_delivery';
        else if (row.status === 'Delivered') normalizedStatus = 'delivered';
        else if (row.status === 'Cancelled') normalizedStatus = 'cancelled';
        else normalizedStatus = (row.status || 'in_kitchen').toLowerCase().replace(/\s+/g, '_');

        return {
          orderId: row.id,
          customer: {
            name: row.customer_name,
            phone: row.customer_phone,
            address: row.delivery_address,
          },
          items: Array.isArray(row.items) ? row.items : [],
          grandTotal: Number(row.total_amount) || 0,
          orderStatus: normalizedStatus,
          placedAt: new Date(row.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          paymentMethod: row.payment_method,
          rawStatus: row.status,
          createdAt: row.created_at,
        };
      });
    } catch (err) {
      console.warn('[Supabase] Fetch orders error:', err.message);
      return null;
    }
  }

  /**
   * Fetch all reservations for Admin Console
   */
  async getReservations() {
    if (!this.isReady()) return null;

    try {
      const { data, error } = await supabase
        .from('reservations')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) {
        console.warn('[Supabase] Fetch reservations failed:', error.message);
        return null;
      }

      if (!data) return [];

      return data.map((row) => ({
        refCode: row.id,
        name: row.customer_name,
        phone: row.customer_phone,
        date: row.reservation_date,
        time: row.time_slot,
        guests: String(row.guests),
        occasion: row.special_requests || 'Standard Table',
        status: (row.status || 'confirmed').toLowerCase(),
        createdAt: row.created_at,
      }));
    } catch (err) {
      console.warn('[Supabase] Fetch reservations error:', err.message);
      return null;
    }
  }

  /**
   * Update order status in Supabase database
   */
  async updateOrderStatus(orderId, newStatus) {
    if (!this.isReady()) return false;

    // Convert internal status key to human title
    let dbStatus = newStatus;
    if (newStatus === 'in_kitchen') dbStatus = 'In Kitchen';
    else if (newStatus === 'out_for_delivery') dbStatus = 'Out for Delivery';
    else if (newStatus === 'delivered') dbStatus = 'Delivered';
    else if (newStatus === 'cancelled') dbStatus = 'Cancelled';

    try {
      const { error } = await supabase
        .from('orders')
        .update({ status: dbStatus })
        .eq('id', orderId);

      if (error) {
        console.warn('[Supabase] Update order status failed:', error.message);
        return false;
      }
      return true;
    } catch (err) {
      console.warn('[Supabase] Update status error:', err.message);
      return false;
    }
  }

  /**
   * Subscribe to real-time changes on orders table
   */
  subscribeToOrders(onPayload) {
    if (!this.isReady()) return () => {};

    try {
      const channel = supabase
        .channel('realtime:orders')
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'orders' },
          (payload) => {
            if (onPayload) onPayload(payload);
          }
        )
        .subscribe();

      return () => {
        supabase.removeChannel(channel);
      };
    } catch (e) {
      console.warn('[Supabase Realtime] Setup error:', e.message);
      return () => {};
    }
  }

  /**
   * Fetch orders for a specific customer/user
   */
  async getUserOrders(userId) {
    if (!this.isReady() || !userId) return [];

    try {
      const { data, error } = await supabase
        .from('orders')
        .select('*')
        .eq('user_id', userId)
        .order('created_at', { ascending: false });

      if (error) {
        console.warn('[Supabase] Fetch user orders failed:', error.message);
        return [];
      }

      if (!data) return [];

      return data.map((row) => {
        let normalizedStatus = 'in_kitchen';
        if (row.status === 'Out for Delivery') normalizedStatus = 'out_for_delivery';
        else if (row.status === 'Delivered') normalizedStatus = 'delivered';
        else if (row.status === 'Cancelled') normalizedStatus = 'cancelled';
        else normalizedStatus = (row.status || 'in_kitchen').toLowerCase().replace(/\s+/g, '_');

        return {
          orderId: row.id,
          customer: {
            name: row.customer_name,
            phone: row.customer_phone,
            address: row.delivery_address,
          },
          items: Array.isArray(row.items) ? row.items : [],
          grandTotal: Number(row.total_amount) || 0,
          subtotal: Number(row.subtotal) || 0,
          gst: Number(row.gst) || 0,
          orderStatus: normalizedStatus,
          placedAt: new Date(row.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          placedDate: new Date(row.created_at).toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' }),
          paymentMethod: row.payment_method,
          rawStatus: row.status,
          createdAt: row.created_at,
        };
      });
    } catch (err) {
      console.warn('[Supabase] getUserOrders error:', err.message);
      return [];
    }
  }

  /**
   * Fetch reservations for a specific customer/user
   */
  async getUserReservations(userId) {
    if (!this.isReady() || !userId) return [];

    try {
      const { data, error } = await supabase
        .from('reservations')
        .select('*')
        .eq('user_id', userId)
        .order('created_at', { ascending: false });

      if (error) {
        console.warn('[Supabase] Fetch user reservations failed:', error.message);
        return [];
      }

      if (!data) return [];

      return data.map((row) => ({
        refCode: row.id,
        name: row.customer_name,
        phone: row.customer_phone,
        date: row.reservation_date,
        time: row.time_slot,
        guests: String(row.guests),
        occasion: row.special_requests || 'Standard Table',
        status: (row.status || 'confirmed').toLowerCase(),
        createdAt: row.created_at,
      }));
    } catch (err) {
      console.warn('[Supabase] getUserReservations error:', err.message);
      return [];
    }
  }
}

export const supabaseService = new SupabaseService();
export default supabaseService;
