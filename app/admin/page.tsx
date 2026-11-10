'use client';

import { useState, useEffect } from 'react';
import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://iepjtxivywkswqxbjrpq.supabase.co',
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImllcGp0eGl2eXdreHdxeGJqcnBxIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTMxODI4MjgsImV4cCI6MjEwODc1ODgyOH0.nQe7-_aVNg8SazN8NffMIZvEjD9iBqMis9_HXuB4x6k'
);

export default function AdminPage() {
  const [dynamicFactor, setDynamicFactor] = useState('1.0');
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState('');

  useEffect(() => {
    async function fetchSettings() {
      const { data } = await supabase
        .from('settings')
        .select('dynamic_factor')
        .eq('id', 1)
        .single();

      if (data) {
        setDynamicFactor(data.dynamic_factor.toString());
      }
      setLoading(false);
    }
    fetchSettings();
  }, []);

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage('');

    const { error } = await supabase
      .from('settings')
      .update({ dynamic_factor: parseFloat(dynamicFactor) })
      .eq('id', 1);

    if (error) {
      setMessage('Erro ao atualizar: ' + error.message);
    } else {
      setMessage('✅ Fator dinâmico atualizado com sucesso para ' + dynamicFactor + 'x!');
    }
  };

  if (loading) return <p style={{ padding: '20px' }}>Carregando painel admin...</p>;

  return (
    <div style={{ padding: '40px', fontFamily: 'sans-serif', maxWidth: '600px', margin: '0 auto' }}>
      <h1>Painel do Administrador ⚙️</h1>
      <p style={{ color: '#666', marginBottom: '30px' }}>Gerencie as configurações globais das corridas em tempo real.</p>

      {message && <div style={{ padding: '10px', backgroundColor: '#e6ffed', color: '#276749', marginBottom: '20px', borderRadius: '4px' }}>{message}</div>}

      <form onSubmit={handleUpdate} style={{ background: 'white', padding: '25px', borderRadius: '8px', border: '1px solid #eaeaea', boxShadow: '0 2px 8px rgba(0,0,0,0.05)' }}>
        <h3 style={{ marginBottom: '15px' }}>Multiplicador de Tarifa Dinâmica</h3>
        <p style={{ fontSize: '14px', color: '#555', marginBottom: '15px' }}>
          Escolha o fator que será multiplicado automaticamente nas novas tarifas calculadas pelo bot do Telegram:
        </p>

        <div style={{ marginBottom: '20px' }}>
          <select 
            value={dynamicFactor} 
            onChange={(e) => setDynamicFactor(e.target.value)}
            style={{ width: '100%', padding: '10px', fontSize: '16px', borderRadius: '4px', border: '1px solid #ccc' }}
          >
            <option value="1.0">1.0x (Normal - Sem acréscimo)</option>
            <option value="1.1">1.1x (+10%)</option>
            <option value="1.2">1.2x (+20%)</option>
            <option value="1.3">1.3x (+30%)</option>
            <option value="1.4">1.4x (+40%)</option>
            <option value="1.5">1.5x (+50% - Pico máximo)</option>
          </select>
        </div>

        <button type="submit" style={{ padding: '10px 20px', backgroundColor: '#0070f3', color: 'white', border: 'none', borderRadius: '4px', fontWeight: 'bold', cursor: 'pointer' }}>
          Salvar Alteração
        </button>
      </form>
    </div>
  );
}