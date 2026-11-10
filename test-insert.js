const { createClient } = require('@supabase/supabase-js');

const supabaseUrl = 'https://fqsgiqzeaelzvwjattnz.supabase.co';
const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImZxc2dpcXplYWVsenZ3amF0dG56Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTMyOTM2ODQsImV4cCI6MjEwODg2OTY4NH0.znQWgw1I__2KniPMJaUe3WKcn23x3tXchIncHhifdIs';

const supabase = createClient(supabaseUrl, supabaseKey);

async function testInsert() {
  console.log('🚀 Iniciando teste de inserção no Supabase...');

  const newTrip = {
    passenger_name: 'Teste Script Diego',
    passenger_phone: '34991590329',
    origin_address: 'Rua Dr Adelio Maciel, 21',
    origin_lat: -18.5789,
    origin_lng: -46.5143,
    destination_address: 'Rua Major Gote, 500',
    destination_lat: -18.5800,
    destination_lng: -46.5150,
    distance_km: 4.5,
    fare_amount: 13.50,
    status: 'PENDING'
  };

  const { data, error } = await supabase
    .from('trips')
    .insert([newTrip])
    .select();

  if (error) {
    console.error('❌ ERRO AO INSERIR NO SUPABASE:', error);
  } else {
    console.log('✅ SUCESSO! Viagem inserida com sucesso:', data);
  }
}

testInsert();