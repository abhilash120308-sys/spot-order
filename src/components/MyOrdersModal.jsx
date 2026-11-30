import React, { useState, useEffect, useCallback } from 'react';
import { 
  X, 
  ShoppingBag, 
  Clock, 
  CheckCircle2, 
  ChefHat, 
  Bike, 
  MapPin, 
  RefreshCw, 
  Calendar,
  AlertCircle,
  ExternalLink
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { supabaseService } from '../services/supabaseService';
import { SpotFoodLogo } from './SpotFoodLogo';

const ORDER_STEPS = [
  { key: 'placed', label: 'Order Confirmed', icon: CheckCircle2 },
  { key: 'in_kitchen', label: 'In Kitchen', icon: ChefHat },
  { key: 'out_for_delivery', label: 'Out for Delivery', icon: Bike },
  { key: 'delivered', label: 'Delivered', icon: CheckCircle2 },
];

export const MyOrdersModal = () => {
  const { user, isOrdersModalOpen, setIsOrdersModalOpen, setIsAuthModalOpen } = useAuth();
  const [activeTab, setActiveTab] = useState('orders'); // 'orders' | 'reservations'
  const [orders, setOrders] = useState([]);
  const [reservations, setReservations] = useState([]);
  const [loading, setLoading] = useState(false);

  const loadUserData = useCallback(async () => {
    if (!user?.id) return;
    setLoading(true);

    try {
      const [userOrders, userRes] = await Promise.all([
        supabaseService.getUserOrders(user.id),
        supabaseService.getUserReservations(user.id),
      ]);
      setOrders(userOrders || []);
      setReservations(userRes || []);
    } catch (err) {
      console.warn('Failed to load user orders:', err);
    } finally {
      setLoading(false);
    }
  }, [user?.id]);

  useEffect(() => {
    if (!isOrdersModalOpen || !user) return;

    loadUserData();

    // Subscribe to live order updates
    const unsubscribe = supabaseService.subscribeToOrders(() => {
      loadUserData();
    });

    return () => {
      if (typeof unsubscribe === 'function') unsubscribe();
    };
  }, [isOrdersModalOpen, user, loadUserData]);

  if (!isOrdersModalOpen) return null;

  // Determine current active step index (0 to 3) for live tracker
  const getStepIndex = (status) => {
    switch (status) {
      case 'in_kitchen':
        return 1;
      case 'out_for_delivery':
        return 2;
      case 'delivered':
        return 3;
      case 'cancelled':
        return -1;
      default:
        return 1; // Default to kitchen
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4">
      {/* Backdrop */}
      <div 
        className="fixed inset-0 bg-black/85 backdrop-blur-md"
        onClick={() => setIsOrdersModalOpen(false)}
      />

      <div className="relative w-full max-w-2xl bg-charcoal-900 border border-white/10 rounded-3xl shadow-2xl overflow-hidden z-10 animate-scale-up flex flex-col max-h-[90vh]">
        
        {/* Header */}
        <div className="p-5 border-b border-white/10 bg-charcoal-850 flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <SpotFoodLogo size="xs" showText={false} />
            <div>
              <h3 className="text-base font-bold font-display text-white flex items-center space-x-2">
                <span>My Dining Activity</span>
                <span className="text-xs px-2 py-0.5 rounded-full bg-fiery/20 text-fiery border border-fiery/30">
                  Live Sync
                </span>
              </h3>
              <p className="text-[11px] text-gray-400">
                Track live orders & table reservations for <span className="text-white font-semibold">{user?.name}</span>
              </p>
            </div>
          </div>
          <div className="flex items-center space-x-2">
            <button
              onClick={loadUserData}
              disabled={loading}
              className="p-2 rounded-xl bg-charcoal-800 text-gray-400 hover:text-white border border-white/5 transition-all hover:border-gold/30 disabled:opacity-50"
              title="Refresh status"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin text-gold' : ''}`} />
            </button>
            <button
              onClick={() => setIsOrdersModalOpen(false)}
              className="p-2 rounded-xl text-gray-400 hover:text-white hover:bg-white/5 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Tab Selector */}
        <div className="px-5 pt-4 pb-2 bg-charcoal-900 flex space-x-3 border-b border-white/5">
          <button
            onClick={() => setActiveTab('orders')}
            className={`flex items-center space-x-2 pb-2 text-xs font-bold uppercase tracking-wider transition-all border-b-2 ${
              activeTab === 'orders'
                ? 'border-fiery text-white'
                : 'border-transparent text-gray-400 hover:text-gray-200'
            }`}
          >
            <ShoppingBag className="w-4 h-4 text-fiery" />
            <span>Orders ({orders.length})</span>
          </button>
          <button
            onClick={() => setActiveTab('reservations')}
            className={`flex items-center space-x-2 pb-2 text-xs font-bold uppercase tracking-wider transition-all border-b-2 ${
              activeTab === 'reservations'
                ? 'border-gold text-white'
                : 'border-transparent text-gray-400 hover:text-gray-200'
            }`}
          >
            <Calendar className="w-4 h-4 text-gold" />
            <span>Table Reservations ({reservations.length})</span>
          </button>
        </div>

        {/* Content Body */}
        <div className="p-5 overflow-y-auto space-y-4 flex-1">
          {activeTab === 'orders' && (
            <>
              {orders.length === 0 ? (
                <div className="py-12 text-center space-y-3">
                  <div className="w-14 h-14 rounded-full bg-white/5 flex items-center justify-center mx-auto text-gray-500">
                    <ShoppingBag className="w-6 h-6" />
                  </div>
                  <h4 className="text-sm font-bold text-gray-200">No Orders Placed Yet</h4>
                  <p className="text-xs text-gray-400 max-w-sm mx-auto">
                    Explore our authentic Biryani, Ghee specials, and crispy chicken starters to place your first feast!
                  </p>
                  <button
                    onClick={() => setIsOrdersModalOpen(false)}
                    className="inline-flex items-center px-4 py-2 rounded-xl bg-gradient-to-r from-fiery to-gold text-charcoal-950 font-bold text-xs uppercase tracking-wider shadow-glow-orange"
                  >
                    Browse Raja Foods Menu
                  </button>
                </div>
              ) : (
                orders.map((order) => {
                  const currentStep = getStepIndex(order.orderStatus);
                  const isCancelled = order.orderStatus === 'cancelled';

                  return (
                    <div
                      key={order.orderId}
                      className="p-5 rounded-2xl bg-charcoal-850 border border-white/10 space-y-4 hover:border-fiery/40 transition-all shadow-md"
                    >
                      {/* Order Header */}
                      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-white/5">
                        <div className="flex items-center space-x-3">
                          <span className="font-mono text-sm font-extrabold text-metallic-gold">
                            #{order.orderId}
                          </span>
                          <span className="text-[11px] text-gray-400 flex items-center space-x-1">
                            <Clock className="w-3.5 h-3.5 text-gray-500" />
                            <span>{order.placedDate || 'Today'} • {order.placedAt}</span>
                          </span>
                        </div>
                        <div className="flex items-center space-x-2">
                          <span className={`px-2.5 py-1 rounded-full text-[11px] font-black uppercase tracking-wider ${
                            order.orderStatus === 'delivered'
                              ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                              : isCancelled
                              ? 'bg-rose-500/20 text-rose-400 border border-rose-500/30'
                              : 'bg-fiery/20 text-neon-orange border border-fiery/40 animate-pulse'
                          }`}>
                            {order.rawStatus || order.orderStatus.replace('_', ' ')}
                          </span>
                          <span className="text-sm font-extrabold text-white">
                            ₹{order.grandTotal}
                          </span>
                        </div>
                      </div>

                      {/* Live Step Progress Tracker */}
                      {!isCancelled && (
                        <div className="py-2">
                          <div className="grid grid-cols-4 relative">
                            {/* Connecting Progress Bar */}
                            <div className="absolute top-3.5 left-[12%] right-[12%] h-0.5 bg-white/10 -z-0">
                              <div
                                className="h-full bg-gradient-to-r from-fiery to-gold transition-all duration-500"
                                style={{
                                  width: `${(Math.max(0, currentStep) / (ORDER_STEPS.length - 1)) * 100}%`
                                }}
                              />
                            </div>

                            {ORDER_STEPS.map((step, idx) => {
                              const StepIcon = step.icon;
                              const isCompleted = idx <= currentStep;
                              const isCurrent = idx === currentStep;

                              return (
                                <div key={step.key} className="flex flex-col items-center text-center relative z-10">
                                  <div
                                    className={`w-7 h-7 rounded-full flex items-center justify-center text-xs transition-all duration-300 ${
                                      isCurrent
                                        ? 'bg-fiery text-white ring-4 ring-fiery/20 shadow-glow-orange scale-110'
                                        : isCompleted
                                        ? 'bg-emerald-500 text-charcoal-950 font-bold'
                                        : 'bg-charcoal-800 text-gray-500 border border-white/10'
                                    }`}
                                  >
                                    <StepIcon className="w-3.5 h-3.5" />
                                  </div>
                                  <span
                                    className={`text-[10px] mt-2 font-semibold ${
                                      isCurrent
                                        ? 'text-fiery font-bold'
                                        : isCompleted
                                        ? 'text-gray-200'
                                        : 'text-gray-500'
                                    }`}
                                  >
                                    {step.label}
                                  </span>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      {/* Order Items Summary */}
                      <div className="space-y-1.5 pt-1">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-gray-400">
                          Dishes Ordered:
                        </span>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                          {order.items.map((it, idx) => (
                            <div key={idx} className="flex items-center justify-between p-2 rounded-lg bg-charcoal-900 border border-white/5">
                              <span className="text-gray-200 truncate pr-2">
                                <span className="text-gold font-bold">{it.quantity || 1}x</span> {it.name}
                              </span>
                              <span className="text-gray-400 font-semibold flex-shrink-0">
                                ₹{(it.price || 0) * (it.quantity || 1)}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>

                      {/* Delivery Address & Details */}
                      {order.customer?.address && (
                        <div className="flex items-start space-x-2 text-[11px] text-gray-400 pt-1">
                          <MapPin className="w-3.5 h-3.5 text-fiery mt-0.5 flex-shrink-0" />
                          <span className="line-clamp-1">{order.customer.address}</span>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </>
          )}

          {activeTab === 'reservations' && (
            <>
              {reservations.length === 0 ? (
                <div className="py-12 text-center space-y-3">
                  <div className="w-14 h-14 rounded-full bg-white/5 flex items-center justify-center mx-auto text-gray-500">
                    <Calendar className="w-6 h-6" />
                  </div>
                  <h4 className="text-sm font-bold text-gray-200">No Reservations Found</h4>
                  <p className="text-xs text-gray-400 max-w-sm mx-auto">
                    Reserve an ambient diner table near Chintal Bus Stop, Hyderabad for an unforgettable evening.
                  </p>
                  <a
                    href="#reservation"
                    onClick={() => setIsOrdersModalOpen(false)}
                    className="inline-flex items-center px-4 py-2 rounded-xl bg-gold/20 text-gold border border-gold/40 font-bold text-xs uppercase tracking-wider hover:bg-gold/30 transition-all"
                  >
                    Reserve Table Now
                  </a>
                </div>
              ) : (
                reservations.map((res) => (
                  <div
                    key={res.refCode}
                    className="p-4 rounded-2xl bg-charcoal-850 border border-white/10 space-y-3"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center space-x-2">
                        <span className="font-mono text-sm font-bold text-metallic-gold">
                          #{res.refCode}
                        </span>
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                          {res.status}
                        </span>
                      </div>
                      <span className="text-xs text-gray-400">
                        {res.guests} Guests
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-2 text-xs">
                      <div className="p-2.5 rounded-xl bg-charcoal-900 border border-white/5">
                        <span className="text-gray-400 block text-[10px] uppercase">Date & Time</span>
                        <span className="font-semibold text-white">{res.date} at {res.time}</span>
                      </div>
                      <div className="p-2.5 rounded-xl bg-charcoal-900 border border-white/5">
                        <span className="text-gray-400 block text-[10px] uppercase">Occasion</span>
                        <span className="font-semibold text-white truncate block">{res.occasion}</span>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 bg-charcoal-850 border-t border-white/10 flex items-center justify-between">
          <div className="text-[11px] text-gray-400">
            Need urgent assistance? Call{' '}
            <a href="tel:+917801048676" className="text-gold font-bold hover:underline">
              +91 78010 48676
            </a>
          </div>
          <button
            onClick={() => setIsOrdersModalOpen(false)}
            className="px-4 py-2 rounded-xl bg-charcoal-800 hover:bg-charcoal-700 text-gray-200 text-xs font-semibold border border-white/10"
          >
            Close
          </button>
        </div>

      </div>
    </div>
  );
};
