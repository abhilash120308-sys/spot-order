import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
import fs from 'fs';

// Read .env directly
const envContent = fs.readFileSync('.env', 'utf-8');
const envVars = {};
envContent.split('\n').forEach(line => {
  const trimmed = line.trim();
  if (trimmed && !trimmed.startsWith('#')) {
    const idx = trimmed.indexOf('=');
    if (idx !== -1) {
      const key = trimmed.slice(0, idx).trim();
      const val = trimmed.slice(idx + 1).trim().replace(/^["']|["']$/g, '');
      envVars[key] = val;
    }
  }
});

let url = envVars.VITE_SUPABASE_URL || '';
let key = envVars.VITE_SUPABASE_ANON_KEY || '';

// Clean up url (strip trailing /rest/v1 and trailing slash)
const cleanUrl = url.replace(/\/rest\/v1\/?$/, '').replace(/\/$/, '');

console.log('--- Configuration Check ---');
console.log('Raw URL from .env:', url);
console.log('Normalized URL:', cleanUrl);
console.log('Key prefix:', key.slice(0, 15) + '...');
console.log('Key length:', key.length);

const supabase = createClient(cleanUrl, key);

async function runTests() {
  const results = {
    connection: false,
    menu_items: { exists: false, count: 0, rlsRead: false, error: null },
    orders: { exists: false, rlsInsert: false, rlsRead: false, error: null },
    reservations: { exists: false, rlsInsert: false, rlsRead: false, error: null },
    subscribers: { exists: false, rlsInsert: false, rlsRead: false, error: null },
  };

  console.log('\n--- 1. Testing Connection & menu_items Table ---');
  try {
    const { data, error, count } = await supabase
      .from('menu_items')
      .select('*', { count: 'exact' });

    if (error) {
      console.log('❌ menu_items error:', error.message, error.code, error.details);
      results.menu_items.error = error.message;
    } else {
      console.log('✅ menu_items table is accessible via RLS!');
      console.log('Total menu_items rows:', data.length);
      results.menu_items.exists = true;
      results.menu_items.count = data.length;
      results.menu_items.rlsRead = true;
      results.connection = true;
      if (data.length > 0) {
        console.log('Sample item:', data[0].name, '(', data[0].category, ')');
      }
    }
  } catch (e) {
    console.log('❌ menu_items exception:', e.message);
  }

  console.log('\n--- 2. Testing orders Table (Insert & Read & Delete) ---');
  const testOrderId = 'RF-TEST-99999';
  try {
    const { data: insertData, error: insertError } = await supabase
      .from('orders')
      .insert([
        {
          id: testOrderId,
          customer_name: 'Test Customer',
          customer_phone: '+91 99999 99999',
          delivery_address: 'Test Address, Hyderabad',
          items: [{ name: 'Chicken Dum Biryani (Regular)', price: 200, quantity: 1 }],
          subtotal: 200,
          gst: 10,
          total_amount: 210,
          payment_method: 'upi',
          status: 'In Kitchen'
        }
      ])
      .select();

    if (insertError) {
      console.log('❌ orders insert error:', insertError.message, insertError.code);
      results.orders.error = insertError.message;
    } else {
      console.log('✅ orders insert successful! Inserted ID:', testOrderId);
      results.orders.exists = true;
      results.orders.rlsInsert = true;
      results.connection = true;

      // Verify read
      const { data: readData, error: readError } = await supabase
        .from('orders')
        .select('*')
        .eq('id', testOrderId);

      if (readError) {
        console.log('❌ orders read error:', readError.message);
      } else {
        console.log('✅ orders read verified! Count:', readData.length);
        results.orders.rlsRead = true;
      }

      // Cleanup
      const { error: delError } = await supabase
        .from('orders')
        .delete()
        .eq('id', testOrderId);

      if (delError) {
        console.log('⚠️ Note on test order cleanup:', delError.message);
      } else {
        console.log('🧹 Cleaned up test order from orders table.');
      }
    }
  } catch (e) {
    console.log('❌ orders exception:', e.message);
  }

  console.log('\n--- 3. Testing reservations Table (Insert & Read & Delete) ---');
  const testRefCode = 'TBL-TEST-9999';
  try {
    const { data: insertRes, error: resError } = await supabase
      .from('reservations')
      .insert([
        {
          id: testRefCode,
          customer_name: 'Test Diner',
          customer_phone: '+91 88888 88888',
          reservation_date: new Date().toISOString().split('T')[0],
          time_slot: '07:30 PM',
          guests: 2,
          special_requests: 'Automated Test Booking',
          status: 'Confirmed'
        }
      ])
      .select();

    if (resError) {
      console.log('❌ reservations insert error:', resError.message, resError.code);
      results.reservations.error = resError.message;
    } else {
      console.log('✅ reservations insert successful! RefCode:', testRefCode);
      results.reservations.exists = true;
      results.reservations.rlsInsert = true;

      // Cleanup
      const { error: delResError } = await supabase
        .from('reservations')
        .delete()
        .eq('id', testRefCode);

      if (delResError) {
        console.log('⚠️ Note on test reservation cleanup:', delResError.message);
      } else {
        console.log('🧹 Cleaned up test reservation.');
      }
    }
  } catch (e) {
    console.log('❌ reservations exception:', e.message);
  }

  console.log('\n--- 4. Testing subscribers Table (Insert & Cleanup) ---');
  const testEmail = `test_subscriber_${Date.now()}@rajafoods.in`;
  try {
    const { data: subData, error: subError } = await supabase
      .from('subscribers')
      .insert([{ email: testEmail }])
      .select();

    if (subError) {
      console.log('❌ subscribers insert error:', subError.message, subError.code);
      results.subscribers.error = subError.message;
    } else {
      console.log('✅ subscribers insert successful! Email:', testEmail);
      results.subscribers.exists = true;
      results.subscribers.rlsInsert = true;

      // Cleanup
      const { error: delSubError } = await supabase
        .from('subscribers')
        .delete()
        .eq('email', testEmail);

      if (delSubError) {
        console.log('⚠️ Note on test subscriber cleanup:', delSubError.message);
      } else {
        console.log('🧹 Cleaned up test subscriber.');
      }
    }
  } catch (e) {
    console.log('❌ subscribers exception:', e.message);
  }

  console.log('\n========================================');
  console.log('FINAL VERIFICATION SUMMARY:');
  console.log(JSON.stringify(results, null, 2));
  console.log('========================================');
}

runTests();
