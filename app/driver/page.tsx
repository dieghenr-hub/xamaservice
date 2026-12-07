'use client';

import React from 'react';

class DriverErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch() {
    // Evita tela de erro 500 estatica; permite recuperacao manual pelo motorista
  }

  handleReload = () => {
    this.setState({ hasError: false });
    if (typeof window !== 'undefined') {
      window.location.reload();
    }
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-slate-950 text-white flex items-center justify-center p-6">
          <div className="max-w-sm w-full bg-slate-900 border border-slate-700 rounded-2xl p-6 text-center space-y-4 shadow-2xl">
            <p className="text-base font-extrabold text-amber-300">Falha ao retomar o painel</p>
            <p className="text-xs text-slate-300">
              A conexão ou o aplicativo sofreu uma pausa em segundo plano. Toque abaixo para recarregar.
            </p>
            <button
              type="button"
              onClick={this.handleReload}
              className="w-full bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold py-3.5 px-4 rounded-xl text-sm shadow-lg cursor-pointer"
            >
              🔄 Recarregar
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

import { useState, useEffect , useRef} from 'react';
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://fqsgiqzeaelzvwjattnz.requireSupabase().co';
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';
const supabase = supabaseUrl && supabaseKey ? createClient(supabaseUrl, supabaseKey) : null;
function requireSupabase() {
if (!supabase) {
throw new Error('Supabase nao configurado');
}
return supabase;
}

export default function HybridDriverPage() {
  const [isMounted, setIsMounted] = useState(false);
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const viewParam = params.get('view');
      if (viewParam === 'login' || viewParam === 'register' || viewParam === 'home') {
        setAuthView(viewParam);
      }
    }
  }, []);
  const [isAuthChecking, setIsAuthChecking] = useState(true);

  const [user, setUser] = useState<any>(() => {
    if (typeof window !== 'undefined') {
      try {
        const saved = localStorage.getItem('xamacar_driver_user');
        return saved ? JSON.parse(saved) : null;
      } catch (e) {
        return null;
      }
    }
    return null;
  });

  const [authView, setAuthView] = useState<'home' | 'login' | 'register'>('home');
  const [adminSubView, setAdminSubView] = useState<'selector' | 'driver' | 'crm' | 'change_password'>('selector');

  const [crmTab, setCrmTab] = useState<'dashboard' | 'drivers' | 'trips' | 'settings'>('dashboard');
  const [driverFilterTab, setDriverFilterTab] = useState<'all' | 'online' | 'offline' | 'pending' | 'blocked'>('all');
  const [driverViewTab, setDriverViewTab] = useState<'praca' | 'reports'>('praca');
  const [driverReportPeriod, setDriverReportPeriod] = useState<'day' | 'week' | 'month' | 'year' | 'all'>('day');
  const [driverCompletedTrips, setDriverCompletedTrips] = useState<any[]>([]);
  const [tripMessages, setTripMessages] = useState<any[]>([]);
  const [chatInput, setChatInput] = useState<string>('');
  const [isSendingChat, setIsSendingChat] = useState<boolean>(false);
  const [chatNotice, setChatNotice] = useState<string>('');
  const [crmPeriodFilter, setCrmPeriodFilter] = useState<'day' | 'week' | 'month' | 'year' | 'all'>('all');
  const [crmScopeMode, setCrmScopeMode] = useState<'global' | 'individual'>('global');
  const [crmSelectedDriver, setCrmSelectedDriver] = useState<string>('all');

  const [isOnline, setIsOnline] = useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      return localStorage.getItem('xamacar_driver_online') === 'true';
    }
    return false;
  });
  const [maxRadiusKm, setMaxRadiusKm] = useState<number>(2.0);

  // Oculta exclusivamente "Ganhos Hoje" e "Meu Saldo" (e saldos do CRM)
  const [hideFinancials, setHideFinancials] = useState<boolean>(false);

  const [loginIdentifier, setLoginIdentifier] = useState('');
  const [loginPassword, setLoginPassword] = useState('');

  const [regName, setRegName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regVehicleModel, setRegVehicleModel] = useState('');
  const [regVehicleYear, setRegVehicleYear] = useState('');
  const [regVehiclePlate, setRegVehiclePlate] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [isRegistering, setIsRegistering] = useState(false);
  const [registerSuccessMessage, setRegisterSuccessMessage] = useState(false);

  const [driverLocation, setDriverLocation] = useState<{ lat: number; lon: number } | null>(null);
  const [pendingTrips, setPendingTrips] = useState<any[]>([]);
  const [gpsChooserTarget, setGpsChooserTarget] = useState<'origin' | 'destination' | null>(null);
  const [resumeLoadFailed, setResumeLoadFailed] = useState<boolean>(false);
  const [rejectedTripIds, setRejectedTripIds] = useState<string[]>([]);
  const [activeTrip, setActiveTrip] = useState<any>(() => {
    if (typeof window !== 'undefined') {
      try {
        const saved = localStorage.getItem('xamacar_active_trip');
        return saved ? JSON.parse(saved) : null;
      } catch (e) {
        return null;
      }
    }
    return null;
  });

  const [completedTripsCount, setCompletedTripsCount] = useState<number>(0);
  const [todayEarnings, setTodayEarnings] = useState<number>(0.0);
  const [pickupDistanceKm, setPickupDistanceKm] = useState<number>(1.7);

  const [timerSeconds, setTimerSeconds] = useState<number>(180);
  const [isTimerRunning, setIsTimerRunning] = useState<boolean>(false);
  const [passengerRating, setPassengerRating] = useState<number>(5);
  const [cancellationAlert, setCancellationAlert] = useState<string | null>(null);

  const [crmTrips, setCrmTrips] = useState<any[]>([]);
  const [crmDrivers, setCrmDrivers] = useState<any[]>([]);
  const [newAdminPassword, setNewAdminPassword] = useState('');
  const [confirmAdminPassword, setConfirmAdminPassword] = useState('');

  const [feeConfig, setFeeConfig] = useState<{
    activeMode: 'fixed' | 'percent';
    fixedFee: number;
    percentFee: number;
    minBalance: number;
  }>(() => {
    if (typeof window !== 'undefined') {
      try {
        const saved = localStorage.getItem('xamacar_credit_fee_config');
        if (saved) {
          const parsed = JSON.parse(saved);
          return {
            activeMode: parsed.activeMode === 'percent' ? 'percent' : 'fixed',
            fixedFee: Number(parsed.fixedFee ?? 2.0),
            percentFee: Number(parsed.percentFee ?? 10.0),
            minBalance: 1.5
          };
        }
      } catch (e) {}
    }
    return { activeMode: 'fixed', fixedFee: 2.0, percentFee: 10.0, minBalance: 1.5 };
  });
  useEffect(() => {
    // xamacar_credit_fee_config synced from supabase
    let active = true;
    (async () => {
      try {
        const { data } = await requireSupabase()
          .from('settings')
          .select('fee_mode, fixed_fee, percent_fee')
          .eq('id', 1)
          .maybeSingle();
        if (!active || !data) return;
        setFeeConfig((prev) => {
          const next = {
            ...prev,
            activeMode: data.fee_mode === 'percent' ? 'percent' : (data.fee_mode === 'fixed' ? 'fixed' : prev.activeMode),
            fixedFee: data.fixed_fee !== undefined && data.fixed_fee !== null ? Number(data.fixed_fee) : prev.fixedFee,
            percentFee: data.percent_fee !== undefined && data.percent_fee !== null ? Number(data.percent_fee) : prev.percentFee
          };
          if (typeof window !== 'undefined') {
            localStorage.setItem('xamacar_credit_fee_config', JSON.stringify(next));
          }
          return next;
        });
      } catch (e) {}
    })();
    return () => { active = false; };
  }, []);
  const [calcConfig, setCalcConfig] = useState({
    gasPrice: 6.19,
    fuelConsumption: 8.0,
    profitMultiplier: 3.0,
    baseFareMinimum: 11.49,
    standardPickupKm: 2.0
  });

  useEffect(() => {
    setIsMounted(true);
    if (typeof window !== 'undefined') {
      const savedConfig = localStorage.getItem('xamacar_calc_config');
      if (savedConfig) {
        try { setCalcConfig(JSON.parse(savedConfig)); } catch (e) {}
      }
      setIsAuthChecking(false);
    }
  }, []);

  useEffect(() => {
    if (!isMounted) return;
    if (typeof window !== 'undefined') {
      if (user) {
        localStorage.setItem('xamacar_driver_user', JSON.stringify(user));
      } else {
        localStorage.removeItem('xamacar_driver_user');
      }
    }
  }, [user, isMounted]);

  useEffect(() => {
    if (!isMounted) return;
    if (typeof window !== 'undefined') {
      localStorage.setItem('xamacar_driver_online', String(isOnline));
    }
  }, [isOnline, isMounted]);

  useEffect(() => {
    if (!isMounted) return;
    if (activeTrip) {
      localStorage.setItem('xamacar_active_trip', JSON.stringify(activeTrip));
    } else {
      localStorage.removeItem('xamacar_active_trip');
    }
  }, [activeTrip, isMounted]);

  useEffect(() => {
    const isDriverSession = Boolean(isMounted && user && (user.type === 'driver' || (user.type === 'admin' && adminSubView === 'driver')));
    if (!isDriverSession) return;
    let active = true;
    const syncDriverBalance = async () => {
      try {
        const { data: allDrivers } = await requireSupabase()
          .from('drivers')
          .select('id, name, phone, email, vehicle_model, vehicle_plate, balance, is_blocked, is_approved, created_at')
          .order('created_at', { ascending: false });
        if (!active || !Array.isArray(allDrivers) || allDrivers.length === 0) return;

        const cleanPhone = String(user.phone || (user.type === 'admin' ? '34991590329' : '')).replace(/\D/g, '');
        const cleanEmail = String(user.email || (user.type === 'admin' ? 'dieghenr@hotmail.com' : '')).trim().toLowerCase();
        const cleanName = String(user.name || (user.type === 'admin' ? 'Diego Henrique' : '')).trim().toLowerCase();

        const targetId = user.id || (user.type === 'admin' ? '1c789eee-7aa8-4929-b728-5c33bfb71d03' : '');
        const targetEmail = String(user.email || (user.type === 'admin' ? 'dieghenr@hotmail.com' : '')).trim().toLowerCase();
        const targetPhone = String(user.phone || '').replace(/\D/g, '');

        const matchedDriver =
          (targetId ? allDrivers.find((d: any) => String(d.id) === String(targetId)) : null) ||
          (targetEmail ? allDrivers.find((d: any) => String(d.email || '').trim().toLowerCase() === targetEmail) : null) ||
          (targetPhone ? allDrivers.find((d: any) => String(d.phone || '').replace(/\D/g, '') === targetPhone) : null) ||
          null;

        if (!matchedDriver) return;

        const resolvedBal = Number(matchedDriver.balance ?? 0);
        setUser((prev: any) => {
          if (!prev) return prev;
          const prevBal = Number(prev.balance ?? 0);
          const nextVehicleModel = prev.vehicleModel || ((matchedDriver as any).vehicle_model) || (prev.type === 'admin' ? 'Fiat Palio Attractive 1.4 Branco' : prev.vehicleModel);
          const nextVehiclePlate = prev.vehiclePlate || ((matchedDriver as any).vehicle_plate) || (prev.type === 'admin' ? 'PVW8C38' : prev.vehiclePlate);
          const nextId = prev.id || matchedDriver.id;
          const nextPhone = prev.phone || matchedDriver.phone;
          if (
            prevBal === resolvedBal &&
            prev.vehicleModel === nextVehicleModel &&
            prev.vehiclePlate === nextVehiclePlate &&
            prev.id === nextId &&
            prev.phone === nextPhone
          ) {
            return prev;
          }
          return {
            ...prev,
            id: nextId,
            phone: nextPhone,
            vehicleModel: nextVehicleModel,
            vehiclePlate: nextVehiclePlate,
            balance: resolvedBal
          };
        });
        const minReq = Number(feeConfig?.minBalance ?? 1.5);
        if (resolvedBal < minReq && isOnline) {
          setIsOnline(false);
          if (typeof window !== 'undefined') localStorage.setItem('xamacar_driver_online', 'false');
          if (matchedDriver.id) {
            await requireSupabase().from('drivers').update({ is_online: false }).eq('id', matchedDriver.id);
          }
        }
      } catch (e) {}
    };
    syncDriverBalance();
    const timer = setInterval(syncDriverBalance, 10000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [isMounted, user?.id, user?.type, user?.phone, user?.email, user?.name, adminSubView]);

  useEffect(() => {
    const tripId = activeTrip?.id;
    const st = String(activeTrip?.status || '').toUpperCase();
    const canChat = Boolean(tripId && ['ACCEPTED', 'ARRIVED', 'IN_PROGRESS'].includes(st));
    if (!canChat) {
      setTripMessages([]);
      return;
    }
    let active = true;
    const loadMessages = async () => {
      try {
        const { data } = await requireSupabase()
          .from('trip_messages')
          .select('id, trip_id, sender_role, sender_name, message, created_at')
          .eq('trip_id', tripId)
          .order('created_at', { ascending: true });
        if (active && Array.isArray(data)) {
          setTripMessages(data);
        }
      } catch (e) {}
    };
    loadMessages();
    const poll = setInterval(loadMessages, 3000);
    const channel = requireSupabase()
      .channel(`trip_chat_${tripId}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'trip_messages', filter: `trip_id=eq.${tripId}` }, (payload: any) => {
        if (!active || !payload?.new) return;
        setTripMessages((prev: any[]) => prev.some((m) => m.id === payload.new.id) ? prev : [...prev, payload.new]);
      })
      .subscribe();
    return () => {
      active = false;
      clearInterval(poll);
      requireSupabase().removeChannel(channel);
    };
  }, [activeTrip?.id, activeTrip?.status]);

  async function handleSendTripChat(customText?: string) {
    const msgToSend = String(customText ?? chatInput).trim();
    if (!msgToSend || !activeTrip?.id || isSendingChat) return;
    setIsSendingChat(true);
    setChatNotice('');
    try {
      const driverDisplayName = user?.name || 'Diego Henrique';
      const res = await fetch('/api/trips/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tripId: activeTrip.id,
          message: msgToSend,
          driverName: driverDisplayName
        })
      });
      const json = await res.json();
      if (!res.ok || !json?.success) {
        setChatNotice(json?.error || 'Falha ao enviar mensagem.');
        return;
      }
      if (json.data) {
        setTripMessages((prev: any[]) => prev.some((m) => m.id === json.data.id) ? prev : [...prev, json.data]);
      }
      if (customText === undefined) setChatInput('');
      setChatNotice(json.telegramSent ? 'Enviado ao Telegram do passageiro.' : 'Salvo no chat (sem chat_id no Telegram).');
    } catch (e: any) {
      setChatNotice(e?.message || 'Erro de rede ao enviar mensagem.');
    } finally {
      setIsSendingChat(false);
    }
  }

  useEffect(() => {
    if (user && user.type === 'admin' && adminSubView === 'crm') {
      fetchCrmData();
    }
  }, [user, adminSubView]);

    function isWithinPeriod(dateStr: string | null | undefined, period: 'day' | 'week' | 'month' | 'year' | 'all'): boolean {
    if (period === 'all') return true;
    if (!dateStr) return false;
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return false;
    const now = new Date();
    if (period === 'day') {
      return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth() && d.getDate() === now.getDate();
    }
    if (period === 'week') {
      const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
      return d >= sevenDaysAgo;
    }
    if (period === 'month') {
      return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth();
    }
    if (period === 'year') {
      return d.getFullYear() === now.getFullYear();
    }
    return true;
  }

  async function fetchDriverHistory() {
    if (!user) return;
    const { data, error } = await requireSupabase()
      .from('trips')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(500);

    if (error) {
      console.error('Erro ao buscar historico do motorista:', error);
      return;
    }

    const norm = (v: any) => String(v || '').trim().toLowerCase();
    const userNameNorm = norm(user.name || user.full_name);
    const userIdStr = String(user.id || '').trim();
    const userEmailNorm = norm(user.email);
    const userPhoneNorm = String(user.phone || '').replace(/\D/g, '');

    const completedStatuses = ['COMPLETED', 'CONCLUIDA', 'CONCLUÍDA', 'FINALIZADA'];

    const list = (data || []).filter((t: any) => {
      const st = String(t.status || '').trim().toUpperCase();
      if (!completedStatuses.includes(st)) return false;

      const matchId = userIdStr && t.driver_id && String(t.driver_id).trim() === userIdStr;
      const matchName = userNameNorm && norm(t.driver_name) === userNameNorm;
      const matchEmail = userEmailNorm && t.driver_email && norm(t.driver_email) === userEmailNorm;
      const matchPhone = userPhoneNorm && t.driver_phone && String(t.driver_phone).replace(/\D/g, '') === userPhoneNorm;

      return Boolean(matchId || matchName || matchEmail || matchPhone);
    });

    setDriverCompletedTrips(list);

    const getTripDate = (t: any) => t.completed_at || t.updated_at || t.created_at;
    const todayList = list.filter((t: any) => isWithinPeriod(getTripDate(t), 'day'));
    const sumToday = todayList.reduce((acc: number, t: any) => acc + (Number(t.fare_amount) || 0), 0);
    setCompletedTripsCount(todayList.length);
    setTodayEarnings(sumToday);
  }
  useEffect(() => {
    let wakeLockSentinel: any = null;
    let isCancelled = false;

    const requestWakeLock = async () => {
      if (isCancelled || !isOnline || typeof navigator === 'undefined' || !('wakeLock' in navigator)) {
        return;
      }
      try {
        wakeLockSentinel = await (navigator as any).wakeLock.request('screen');
      } catch (err) {
        // Ignora silenciosamente se o sistema bloquear por economia de bateria ou falta de foco
      }
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible' && isOnline) {
        requestWakeLock();
      }
    };

    if (isOnline) {
      requestWakeLock();
      document.addEventListener('visibilitychange', handleVisibilityChange);
    }

    return () => {
      isCancelled = true;
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      if (wakeLockSentinel) {
        wakeLockSentinel.release().catch(() => {});
        wakeLockSentinel = null;
      }
    };
  }, [isOnline]);

  useEffect(() => {
    if (user?.name && (user?.type !== 'admin' || adminSubView === 'driver')) {
      fetchDriverHistory();
    }
  }, [user, activeTrip]);

  async function fetchCrmData() {
    const { data: tripsData } = await requireSupabase().from('trips').select('*').order('created_at', { ascending: false }).limit(200);
    const { data: driversData } = await requireSupabase().from('drivers').select('*').order('created_at', { ascending: false });
    
    setCrmTrips(tripsData || []);
    setCrmDrivers(driversData || []);
  }

  async function handleApproveDriver(driverId: string, approve: boolean) {
    await requireSupabase().from('drivers').update({ is_approved: approve, status: approve ? 'active' : 'pending' }).eq('id', driverId);
    fetchCrmData();
  }

  async function handleToggleBlockDriver(driverId: string, currentBlocked: boolean) {
    await requireSupabase().from('drivers').update({ is_blocked: !currentBlocked }).eq('id', driverId);
    fetchCrmData();
  }

  async function handleUpdateBalance(driverId: string, currentBalance: number) {
    const val = prompt('Informe o novo saldo/crédito do motorista (R$):', String(currentBalance || 0));
    if (val !== null) {
      const newBal = parseFloat(val);
      if (!isNaN(newBal)) {
        await requireSupabase().from('drivers').update({ balance: newBal }).eq('id', driverId);
        fetchCrmData();
      }
    }
  }

  async function handleChangeAdminPassword(e: React.FormEvent) {
    e.preventDefault();
    if (newAdminPassword !== confirmAdminPassword) {
      alert('As senhas não coincidem!');
      return;
    }
    const { error } = await requireSupabase().from('admin_users').update({ password: newAdminPassword }).eq('cpf', user.cpf);
    if (!error) {
      alert('✅ Senha de administrador alterada com sucesso!');
      setAdminSubView('selector');
    } else {
      alert('Erro ao atualizar senha.');
    }
  }

  useEffect(() => {
    const isDriverSession = Boolean(isMounted && user && (user.type === 'driver' || (user.type === 'admin' && adminSubView === 'driver')));
    if (!isDriverSession) return;
    let cancelled = false;

    const syncActiveTripFromDb = async () => {
      try {
        const { data: activeRows } = await requireSupabase()
          .from('trips')
          .select('*')
          .in('status', ['ACCEPTED', 'ARRIVED', 'IN_PROGRESS'])
          .order('updated_at', { ascending: false })
          .limit(20);

        if (cancelled || !Array.isArray(activeRows)) return;

        const norm = (v: any) => String(v || '').trim().toLowerCase();
        const userIdStr = user?.id ? String(user.id).trim() : '';
        const userNameNorm = norm(user?.name);
        const userEmailNorm = norm(user?.email);
        const userPhoneNorm = String(user?.phone || '').replace(/\D/g, '');

        const mine = activeRows.find((t: any) => {
          const matchId = userIdStr && t.driver_id && String(t.driver_id).trim() === userIdStr;
          const matchName = userNameNorm && norm(t.driver_name) === userNameNorm;
          const matchEmail = userEmailNorm && t.driver_email && norm(t.driver_email) === userEmailNorm;
          const matchPhone = userPhoneNorm && t.driver_phone && String(t.driver_phone).replace(/\D/g, '') === userPhoneNorm;
          return Boolean(matchId || matchName || matchEmail || matchPhone);
        });

        if (mine) {
          setActiveTrip((prev: any) => {
            if (prev && prev.id === mine.id) {
              return {
                ...prev,
                ...mine,
                step_state: prev.step_state || (mine.status === 'ACCEPTED' ? 'ACCEPTED' : prev.step_state),
                frozen_pickup_km: typeof prev.frozen_pickup_km === 'number' ? prev.frozen_pickup_km : prev.frozen_pickup_km,
                frozen_value_per_km: typeof prev.frozen_value_per_km === 'number' ? prev.frozen_value_per_km : prev.frozen_value_per_km
              };
            }
            return {
              ...mine,
              step_state: mine.status === 'ACCEPTED' ? 'ACCEPTED' : undefined
            };
          });
        } else if (activeTrip?.id) {
          const { data: currentTripCheck } = await requireSupabase()
            .from('trips')
            .select('status, passenger_name')
            .eq('id', activeTrip.id)
            .maybeSingle();

          if (!cancelled && currentTripCheck && ['COMPLETED', 'CANCELLED'].includes(String(currentTripCheck.status || '').toUpperCase())) {
            if (String(currentTripCheck.status || '').toUpperCase() === 'CANCELLED') {
              handleTripCancelledByPassenger(currentTripCheck.passenger_name || activeTrip.passenger_name);
            } else {
              setActiveTrip(null);
              if (typeof window !== 'undefined') localStorage.removeItem('xamacar_active_trip');
            }
          }
        }
      } catch (e) {}
    };

    syncActiveTripFromDb();
    const timer = setInterval(syncActiveTripFromDb, 3000);
    const onFocus = () => syncActiveTripFromDb();
    if (typeof window !== 'undefined') {
      window.addEventListener('focus', onFocus);
    }

    return () => {
      cancelled = true;
      clearInterval(timer);
      if (typeof window !== 'undefined') {
        window.removeEventListener('focus', onFocus);
      }
    };
  }, [isMounted, user?.id, user?.name, user?.email, user?.phone, user?.type, adminSubView, activeTrip?.id]);

  useEffect(() => {
    if (!activeTrip?.id) return;
    const tripId = activeTrip.id;
    const verifyTripStatus = async () => {
      const { data } = await requireSupabase().from('trips').select('status, passenger_name').eq('id', tripId).maybeSingle();
      if (data && data.status === 'CANCELLED') {
        handleTripCancelledByPassenger(data.passenger_name || activeTrip.passenger_name);
      }
    };
    const checkInterval = setInterval(verifyTripStatus, 1500);
    return () => clearInterval(checkInterval);
  }, [activeTrip]);

  const seenPendingTripIdsRef = useRef<Set<string>>(new Set());
  const audioCtxRef = useRef<AudioContext | null>(null);
  const resumeSyncTimerRef = useRef<any>(null);
  const isResumingRef = useRef<boolean>(false);

  useEffect(() => {
    const unlockAudio = () => {
      try {
        const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
        if (!AudioCtx) return;
        if (!audioCtxRef.current || audioCtxRef.current.state === 'closed') {
          audioCtxRef.current = new AudioCtx();
        }
        if (audioCtxRef.current.state === 'suspended') {
          audioCtxRef.current.resume().catch(() => {});
        }
      } catch (e) {}
    };
    window.addEventListener('pointerdown', unlockAudio, { passive: true });
    window.addEventListener('touchstart', unlockAudio, { passive: true });
    window.addEventListener('keydown', unlockAudio, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', unlockAudio);
      window.removeEventListener('touchstart', unlockAudio);
      window.removeEventListener('keydown', unlockAudio);
    };
  }, []);

  function playNewTripChime() {
    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioCtx) return;
      if (!audioCtxRef.current || audioCtxRef.current.state === 'closed') {
        audioCtxRef.current = new AudioCtx();
      }
      const ctx = audioCtxRef.current;
      if (ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }
      const notes = [
        { freq: 523.25, start: 0.0, dur: 0.16 },
        { freq: 659.25, start: 0.13, dur: 0.16 },
        { freq: 783.99, start: 0.26, dur: 0.18 },
        { freq: 1046.5, start: 0.40, dur: 0.28 }
      ];
      notes.forEach(({ freq, start, dur }) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        const t0 = ctx.currentTime + start;
        const t1 = t0 + dur;
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, t0);
        gain.gain.setValueAtTime(0.0001, t0);
        gain.gain.exponentialRampToValueAtTime(0.24, t0 + 0.03);
        gain.gain.exponentialRampToValueAtTime(0.0001, t1);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(t0);
        osc.stop(t1 + 0.02);
      });
      if (typeof navigator !== 'undefined' && navigator.vibrate) {
        navigator.vibrate([140, 80, 180]);
      }
    } catch (e) {}
  }

  useEffect(() => {
    const isDriverActive = Boolean(
      isMounted &&
      user &&
      (user.type === 'driver' || (user.type === 'admin' && adminSubView === 'driver'))
    );
    if (!isDriverActive || !isOnline || activeTrip || pendingTrips.length === 0) return;

    playNewTripChime();
    const ringInterval = setInterval(() => {
      playNewTripChime();
    }, 2600);

    return () => clearInterval(ringInterval);
  }, [isMounted, user, adminSubView, isOnline, activeTrip, pendingTrips.length]);
  function handleTripCancelledByPassenger(passengerName: string) {
    try {
      const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
      const playBeep = (offset: number) => {
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(880, audioCtx.currentTime + offset);
        gain.gain.setValueAtTime(1, audioCtx.currentTime + offset);
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start(audioCtx.currentTime + offset);
        osc.stop(audioCtx.currentTime + offset + 0.3);
      };
      playBeep(0); playBeep(0.35); playBeep(0.7);
    } catch (e) {}

    if (typeof navigator !== 'undefined' && navigator.vibrate) {
      navigator.vibrate([400, 150, 400, 150, 600]);
    }

    setActiveTrip(null);
    localStorage.removeItem('xamacar_active_trip');
    setCancellationAlert(`O passageiro (${passengerName || 'Passageiro'}) CANCELOU a corrida!`);
    fetchTrips();
  }

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const handleResumeStability = () => {
      if (document.visibilityState !== 'visible') return;
      if (resumeSyncTimerRef.current) clearTimeout(resumeSyncTimerRef.current);
      resumeSyncTimerRef.current = setTimeout(() => {
        if (isResumingRef.current) return;
        isResumingRef.current = true;
        try {
          setResumeLoadFailed(false);
          if (user && (user.type === 'driver' || adminSubView === 'driver') && !activeTrip) {
            Promise.resolve(fetchTrips()).catch(() => {
              setResumeLoadFailed(true);
            });
          }
        } catch (e) {
          setResumeLoadFailed(true);
        } finally {
          setTimeout(() => {
            isResumingRef.current = false;
          }, 1200);
        }
      }, 800);
    };

    const handleUnhandledRejection = (event: PromiseRejectionEvent) => {
      if (event && typeof event.preventDefault === 'function') {
        event.preventDefault();
      }
    };

    document.addEventListener('visibilitychange', handleResumeStability);
    window.addEventListener('unhandledrejection', handleUnhandledRejection);

    return () => {
      if (resumeSyncTimerRef.current) clearTimeout(resumeSyncTimerRef.current);
      document.removeEventListener('visibilitychange', handleResumeStability);
      window.removeEventListener('unhandledrejection', handleUnhandledRejection);
    };
  }, [user, adminSubView, activeTrip]);

  useEffect(() => {
    if (navigator.geolocation) {
      const watchId = navigator.geolocation.watchPosition(
        (pos) => setDriverLocation({ lat: pos.coords.latitude, lon: pos.coords.longitude }),
        (err) => console.error(err),
        { enableHighAccuracy: true }
      );
      return () => navigator.geolocation.clearWatch(watchId);
    }
  }, []);

  useEffect(() => {
    if (user && (user.type === 'driver' || adminSubView === 'driver')) {
      if (!activeTrip) fetchTrips();
      const interval = setInterval(() => {
        if (!activeTrip) fetchTrips();
      }, 3000);
      return () => clearInterval(interval);
    }
  }, [user, adminSubView, isOnline, activeTrip, maxRadiusKm, rejectedTripIds]);

  useEffect(() => {
    let interval: any = null;
    if (isTimerRunning && timerSeconds > 0) {
      interval = setInterval(() => setTimerSeconds((prev) => prev - 1), 1000);
    } else if (timerSeconds === 0) {
      setIsTimerRunning(false);
    }
    return () => clearInterval(interval);
  }, [isTimerRunning, timerSeconds]);

  useEffect(() => {
    if (!activeTrip) return;
    if (typeof activeTrip.frozen_pickup_km === 'number') {
      setPickupDistanceKm(activeTrip.frozen_pickup_km);
      return;
    }
    if (driverLocation && activeTrip?.origin_lat && activeTrip?.origin_lon) {
      fetch(`https://router.project-osrm.org/route/v1/driving/${driverLocation.lon},${driverLocation.lat};${activeTrip.origin_lon},${activeTrip.origin_lat}?overview=false`)
        .then(res => res.json())
        .then(data => {
          if (data.routes && data.routes.length > 0) {
            const initialPickupKm = data.routes[0].distance / 1000;
            const mainKm = Number(activeTrip.distance_km || 3.0);
            const fare = Number(activeTrip.fare_amount || 11.49);
            const totKm = mainKm + initialPickupKm;
            const frozenValPerKm = totKm > 0 ? fare / totKm : 2.32;

            setPickupDistanceKm(initialPickupKm);
            setActiveTrip((prev: any) =>
              prev && prev.id === activeTrip.id && typeof prev.frozen_pickup_km !== 'number'
                ? { ...prev, frozen_pickup_km: initialPickupKm, frozen_value_per_km: frozenValPerKm }
                : prev
            );
          }
        })
        .catch(err => console.error(err));
    }
  }, [driverLocation, activeTrip]);

  function getDistanceKm(lat1: number, lon1: number, lat2: number, lon2: number) {
    const R = 6371;
    const dLat = (lat2 - lat1) * (Math.PI / 180);
    const dLon = (lon2 - lon1) * (Math.PI / 180);
    const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) + Math.cos(lat1 * (Math.PI / 180)) * Math.cos(lat2 * (Math.PI / 180)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
    return R * (2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
  }

  async function fetchTrips() {
    if (activeTrip) return;

    const minRequiredBalance = Number(feeConfig?.minBalance ?? 1.5);
    const hasSufficientBalance = Number(user?.balance ?? 0) >= minRequiredBalance;

    if (isOnline && hasSufficientBalance) {
      const { data: pendingData } = await requireSupabase().from('trips').select('*').eq('status', 'PENDING').order('created_at', { ascending: false });
      if (pendingData) {
        const now = new Date().getTime();
        const cycleDurationSec = 20;
        const maxCycles = 3;
        const totalAuctionWindowSec = cycleDurationSec * maxCycles;

        const activeAuctionTrips: any[] = [];

        for (const trip of pendingData) {
          const createdAt = new Date(trip.created_at || now).getTime();
          const elapsedSeconds = Math.max(0, (now - createdAt) / 1000);
          const currentCycle = Math.min(maxCycles, Math.floor(elapsedSeconds / cycleDurationSec) + 1);

          // Encerra automaticamente apenas após completar os 3 ciclos de leilão
          if (elapsedSeconds >= totalAuctionWindowSec) {
            fetch('/api/trips/status', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ tripId: trip.id, action: 'EXPIRED' })
            }).catch(() => {});
            continue;
          }

          if (rejectedTripIds.includes(trip.id)) continue;

          if (!trip.origin_lat || !trip.origin_lon || !driverLocation) {
            activeAuctionTrips.push({ ...trip, _auctionCycle: currentCycle, _maxCycles: maxCycles });
            continue;
          }

          const distToDriver = getDistanceKm(driverLocation.lat, driverLocation.lon, trip.origin_lat, trip.origin_lon);
          if (currentCycle === 1) {
            if (distToDriver <= 0.8) activeAuctionTrips.push({ ...trip, _auctionCycle: currentCycle, _maxCycles: maxCycles });
          } else if (currentCycle === 2) {
            if (maxRadiusKm === 99 || distToDriver <= maxRadiusKm) {
              activeAuctionTrips.push({ ...trip, _auctionCycle: currentCycle, _maxCycles: maxCycles });
            }
          } else {
            activeAuctionTrips.push({ ...trip, _auctionCycle: currentCycle, _maxCycles: maxCycles });
          }
        }

        const currentIds = new Set<string>(activeAuctionTrips.map((t: any) => String(t.id)));
        const hasBrandNewTrip = activeAuctionTrips.some((t: any) => !seenPendingTripIdsRef.current.has(String(t.id)));
        seenPendingTripIdsRef.current = currentIds;
        if (hasBrandNewTrip) playNewTripChime();
        setPendingTrips(activeAuctionTrips);
      } else {
        setPendingTrips([]);
      }
    } else {
      setPendingTrips([]);
    }

    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);
    const todayISOString = todayStart.toISOString();

    const { data: completedData } = await requireSupabase()
      .from('trips')
      .select('fare_amount, created_at')
      .eq('status', 'COMPLETED')
      .gte('created_at', todayISOString);

    if (completedData) {
      setCompletedTripsCount(completedData.length);
      const sum = completedData.reduce((acc, curr) => acc + (Number(curr.fare_amount) || 0), 0);
      setTodayEarnings(sum);
    }
  }

  async function toggleOnlineStatus() {
    const nextState = !isOnline;
    setIsOnline(nextState);
    if (typeof window !== 'undefined') {
      localStorage.setItem('xamacar_driver_online', String(nextState));
    }
    if (user?.id && user.type === 'driver') {
      await requireSupabase().from('drivers').update({ is_online: nextState }).eq('id', user.id);
    }
  }

  async function handleAcceptTrip(tripId: string) {
    const minRequiredBalance = Number(feeConfig?.minBalance ?? 1.5);
    if (Number(user?.balance ?? 0) < minRequiredBalance) {
      alert('🛑 Seu saldo está negativo! Regularize com a administração.');
      return;
    }

    const driverName = user?.name || 'Motorista XamaCar';
    const vehicleModel = user?.vehicleModel || 'Carro Cadastrado';
    const vehiclePlate = user?.vehiclePlate || 'ABC-1234';

    const { data: updatedTrip } = await requireSupabase()
      .from('trips')
      .update({
        status: 'ACCEPTED',
        driver_name: driverName,
        driver_vehicle: vehicleModel,
        driver_plate: vehiclePlate
      })
      .eq('id', tripId)
      .eq('status', 'PENDING')
      .select()
      .maybeSingle();

    if (updatedTrip) {
      const mainKmAtAccept = Number(updatedTrip.distance_km || 3.0);
      const pickupKmAtAccept =
        driverLocation && updatedTrip.origin_lat && updatedTrip.origin_lon
          ? getDistanceKm(driverLocation.lat, driverLocation.lon, updatedTrip.origin_lat, updatedTrip.origin_lon)
          : 1.7;
      const totKmAtAccept = mainKmAtAccept + pickupKmAtAccept;
      const fareAtAccept = Number(updatedTrip.fare_amount || 11.49);
      const valPerKmAtAccept = totKmAtAccept > 0 ? fareAtAccept / totKmAtAccept : 2.0;

      setPickupDistanceKm(pickupKmAtAccept);
      setActiveTrip({
        ...updatedTrip,
        step_state: 'ACCEPTED',
        frozen_pickup_km: pickupKmAtAccept,
        frozen_value_per_km: valPerKmAtAccept
      });
      setPendingTrips([]);

      try {
        await fetch('/api/trips/status', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ 
            tripId: updatedTrip.id, 
            action: 'ACCEPTED',
            driverName,
            vehicleModel,
            vehiclePlate
          })
        });
      } catch (err) {
        console.error('Erro no aviso de aceite:', err);
      }
    } else {
      alert('⚠️ Outro motorista já aceitou esta chamada ou ela foi cancelada!');
      fetchTrips();
    }
  }

  async function handleRejectTrip(tripId: string) {
    setRejectedTripIds(prev => (prev.includes(tripId) ? prev : [...prev, tripId]));
    setPendingTrips(prev => prev.filter(t => t.id !== tripId));
    try {
      await fetch('/api/trips/status', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tripId,
          action: 'DRIVER_REJECT',
          driverId: user?.id || null,
          driverName: user?.name || null
        })
      });
    } catch (err) {
      console.error('Erro ao notificar recusa:', err);
    }
  }

  function buildExactMapsNavigationUrl(lat?: number | string | null, lon?: number | string | null, rawAddress?: string | null) {
    const numLat = Number(lat);
    const numLon = Number(lon);

    if (!isNaN(numLat) && !isNaN(numLon) && numLat !== 0 && numLon !== 0) {
      return `https://www.google.com/maps/dir/?api=1&destination=${numLat},${numLon}&travelmode=driving`;
    }

    let addr = (rawAddress || '').trim();
    if (!addr) return '#';

    addr = addr
      .replace(/,?\s*Patos de Minas.*$/i, '')
      .replace(/,?\s*MG\b.*$/i, '')
      .replace(/,?\s*Brasil\b.*$/i, '')
      .trim();

    addr = addr
      .replace(/^R\.\s*/i, 'Rua ')
      .replace(/^Av\.\s*/i, 'Avenida ')
      .replace(/^Al\.\s*/i, 'Alameda ')
      .replace(/^Pç\.\s*/i, 'Praça ')
      .replace(/^Pça\.\s*/i, 'Praça ')
      .replace(/\bN[º°o]\s*/gi, '')
      .replace(/\s+-\s+/g, ', ')
      .replace(/\s+/g, ' ')
      .trim();

    const fullQuery = `${addr}, Patos de Minas - MG, 38700-000, Brasil`;
    return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(fullQuery)}&travelmode=driving`;
  }

  function getOriginGpsUrl() {
    if (!activeTrip) return '#';
    return buildExactMapsNavigationUrl(activeTrip.origin_lat, activeTrip.origin_lon, activeTrip.origin_address);
  }

  function getNavigationTargetInfo(target: 'origin' | 'destination') {
    if (!activeTrip) return null;
    const isOrigin = target === 'origin';
    const lat = Number(isOrigin ? activeTrip.origin_lat : activeTrip.destination_lat);
    const lon = Number(isOrigin ? activeTrip.origin_lon : activeTrip.destination_lon);
    const rawAddr = String(isOrigin ? (activeTrip.origin_address || '') : (activeTrip.destination_address || '')).trim();
    const hasCoords = !isNaN(lat) && !isNaN(lon) && lat !== 0 && lon !== 0;

    let cleanAddr = rawAddr
      .replace(/,?\s*Patos de Minas.*$/i, '')
      .replace(/,?\s*MG\b.*$/i, '')
      .replace(/,?\s*Brasil\b.*$/i, '')
      .replace(/\s+/g, ' ')
      .trim();

    const fullAddress = cleanAddr ? `${cleanAddr}, Patos de Minas - MG, 38700-000, Brasil` : '';
    return { hasCoords, lat, lon, fullAddress };
  }

  function getNavigationUrlForApp(appChoice: 'maps' | 'waze', target: 'origin' | 'destination'): string {
    const info = getNavigationTargetInfo(target);
    if (!info) return '#';

    const isAndroid = typeof navigator !== 'undefined' && /Android/i.test(navigator.userAgent || '');
    const isStandaloneOrWebView =
      typeof navigator !== 'undefined' &&
      (/wv\)/i.test(navigator.userAgent || '') ||
        Boolean((window as any).ReactNativeWebView) ||
        Boolean((window as any).Android));

    if (appChoice === 'waze') {
      if (info.hasCoords) return `https://www.waze.com/ul?ll=${info.lat},${info.lon}&navigate=yes`;
      if (info.fullAddress) return `https://www.waze.com/ul?q=${encodeURIComponent(info.fullAddress)}&navigate=yes`;
    } else {
      if (isAndroid && isStandaloneOrWebView) {
        if (info.hasCoords) return `geo:${info.lat},${info.lon}?q=${info.lat},${info.lon}`;
        if (info.fullAddress) return `geo:0,0?q=${encodeURIComponent(info.fullAddress)}`;
      }
      if (info.hasCoords) return `https://www.google.com/maps/dir/?api=1&destination=${info.lat},${info.lon}&travelmode=driving`;
      if (info.fullAddress) return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(info.fullAddress)}&travelmode=driving`;
    }
    return '#';
  }

  function getDestinationGpsUrl() {
    if (!activeTrip) return '#';
    return buildExactMapsNavigationUrl(activeTrip.destination_lat, activeTrip.destination_lon, activeTrip.destination_address);
  }

  async function handleArrivedAtOrigin() {
    if (!activeTrip) return;
    setActiveTrip((prev: any) => ({ ...prev, status: 'ARRIVED' }));
    setTimerSeconds(180);
    setIsTimerRunning(true);
    try {
      await fetch('/api/trips/status', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tripId: activeTrip.id, action: 'ARRIVED' })
      });
    } catch (err) {}
  }

  async function handleStartTrip() {
    if (!activeTrip) return;
    setIsTimerRunning(false);
    setActiveTrip((prev: any) => ({ ...prev, status: 'IN_PROGRESS' }));
    try {
      await fetch('/api/trips/status', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tripId: activeTrip.id, action: 'START_TRIP' })
      });
    } catch (err) {}
  }

  async function handleCompleteTrip() {
    if (!activeTrip) return;
    setActiveTrip((prev: any) => ({ ...prev, status: 'COMPLETED' }));
    const resolvedPhone = user?.phone || (user?.type === 'admin' ? '34991590329' : '');
    const resolvedEmail = user?.email || (user?.type === 'admin' ? 'dieghenr@hotmail.com' : '');
    const resolvedName = user?.name || activeTrip.driver_name || (user?.type === 'admin' ? 'Diego Henrique' : '');

    try {
      const res = await fetch('/api/trips/status', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tripId: activeTrip.id,
          action: 'COMPLETE_TRIP',
          finalFare: activeTrip.fare_amount,
          driverId: user?.id || null,
          driverName: resolvedName,
          driverPhone: resolvedPhone,
          driverEmail: resolvedEmail,
          feeConfig
        })
      });
      const data = await res.json().catch(() => null);
      if (data && typeof data.newBalance === 'number' && !Number.isNaN(data.newBalance)) {
        setUser((prev: any) => prev ? { ...prev, balance: data.newBalance } : prev);
      } else {
        const fareVal = Number(activeTrip.fare_amount ?? 11.49);
        const feeToDeduct = feeConfig.activeMode === 'percent'
          ? Number(((fareVal * Number(feeConfig.percentFee ?? 10)) / 100).toFixed(2))
          : Number(Number(feeConfig.fixedFee ?? 2).toFixed(2));

        const { data: allDrivers } = await requireSupabase().from('drivers').select('id, name, full_name, phone, email, balance');
        const matched = Array.isArray(allDrivers) ? allDrivers.find((d: any) => {
          if (user?.id && String(d.id) === String(user.id)) return true;
          const p = String(d.phone || '').replace(/\D/g, '');
          const e = String(d.email || '').trim().toLowerCase();
          const n = String(d.name || d.full_name || '').trim().toLowerCase();
          return (resolvedPhone && p === String(resolvedPhone).replace(/\D/g, '')) ||
                 (resolvedEmail && e === resolvedEmail.toLowerCase()) ||
                 (resolvedName && n === resolvedName.toLowerCase());
        }) : null;

        if (matched) {
          const updatedBal = Number((Number(matched.balance ?? 0) - feeToDeduct).toFixed(2));
          await requireSupabase().from('drivers').update({ balance: updatedBal }).eq('id', matched.id);
          setUser((prev: any) => prev ? { ...prev, balance: updatedBal } : prev);
        }
      }
    } catch (err) {}
  }

  async function handleSavePassengerRating() {
    if (!activeTrip) return;
    await requireSupabase().from('trips').update({ passenger_rating: passengerRating }).eq('id', activeTrip.id);
    setActiveTrip(null);
    localStorage.removeItem('xamacar_active_trip');
    setTimerSeconds(180);
    setIsTimerRunning(false);
    alert('✨ Corrida finalizada com sucesso!');
    fetchTrips();
  }

  async function handleDriverCancelActiveTrip() {
    if (!activeTrip) return;
    if (confirm('Tem certeza que deseja cancelar esta corrida? O passageiro será avisado.')) {
      const tripId = activeTrip.id;
      setActiveTrip(null);
      localStorage.removeItem('xamacar_active_trip');
      setIsTimerRunning(false);

      try {
        await fetch('/api/trips/status', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ tripId, action: 'DRIVER_CANCEL' })
        });
      } catch (err) {}
      fetchTrips();
    }
  }

  function handleLogout() {
    setUser(null);
    localStorage.removeItem('xamacar_driver_user');
    localStorage.removeItem('xamacar_active_trip');
    localStorage.removeItem('xamacar_driver_online');
    setAuthView('home');
    setAdminSubView('selector');
  }

  async function handleGeneralLogin(e: React.FormEvent) {
    e.preventDefault();
    const cleanInput = loginIdentifier.trim();
    const digitsOnly = cleanInput.replace(/\D/g, '');

    const adminIdentifiers = ['dieghenr@hotmail.com', '08808206670', '34991590329'];
    const isAdminIntent = adminIdentifiers.some(id => cleanInput.toLowerCase() === id.toLowerCase() || digitsOnly === id);

    if (isAdminIntent) {
      const { data: adminData } = await requireSupabase()
        .from('admin_users')
        .select('*')
        .eq('cpf', '08808206670')
        .maybeSingle();

      if (adminData && adminData.password === loginPassword) {
        const adminUser = { 
          type: 'admin', 
          name: adminData.name || 'Diego Henrique', 
          cpf: adminData.cpf 
        };
        setUser(adminUser);
        localStorage.setItem('xamacar_driver_user', JSON.stringify(adminUser));
        setAdminSubView('selector');
        return;
      } else {
        alert('⚠️ Senha de Administrador incorreta.');
        return;
      }
    }

    const { data: driverData } = await requireSupabase()
      .from('drivers')
      .select('*')
      .or(`phone.eq.${cleanInput},email.eq.${cleanInput},phone.eq.${digitsOnly}`)
      .maybeSingle();

    if (driverData) {
      if (driverData.is_blocked) { alert('❌ Conta bloqueada.'); return; }
      if (driverData.is_approved === false) { alert('⏳ Seu cadastro ainda está aguardando aprovação da administração.'); return; }
      
      const driverUser = { 
        id: driverData.id, 
        type: 'driver', 
        name: driverData.name || driverData.full_name, 
        phone: driverData.phone, 
        vehicleModel: driverData.vehicle_model, 
        vehiclePlate: driverData.vehicle_plate, 
        balance: driverData.balance || 0 
      };
      setUser(driverUser);
      const onlineState = Boolean(driverData.is_online ?? false);
      setIsOnline(onlineState);
      localStorage.setItem('xamacar_driver_user', JSON.stringify(driverUser));
      localStorage.setItem('xamacar_driver_online', String(onlineState));
      return;
    }

    if (cleanInput.includes('@')) {
      setRegEmail(cleanInput.toLowerCase());
    } else if (digitsOnly.length >= 8) {
      setRegPhone(digitsOnly);
    }
    setAuthView('register');
    alert('ℹ️ Usuário não identificado. Você foi direcionado para a aba de Cadastro.');
    return;
  }

  async function handleRegisterDriver(e: React.FormEvent) {
    e.preventDefault();
    if (isRegistering) return;
    setIsRegistering(true);

    try {
      const cleanPhone = regPhone.replace(/\D/g, '');
      const cleanEmail = regEmail.trim().toLowerCase();

      const payload = {
        name: regName.trim(),
        email: cleanEmail,
        phone: cleanPhone,
        vehicle_model: `${regVehicleModel.trim()} (${regVehicleYear.trim()})`,
        vehicle_plate: regVehiclePlate.trim().toUpperCase(),
        password: regPassword,
        is_approved: false,
        is_online: false,
        status: 'pending',
        balance: 0
      };

      const { error } = await requireSupabase().from('drivers').insert([payload]);

      if (!error) {
        setRegisterSuccessMessage(true);
      } else {
        console.error('Erro detalhado Supabase (drivers):', error);
        alert(`Erro ao cadastrar: ${error.message || 'Verifique os dados ou permissões do banco.'}`);
      }
    } catch (err: any) {
      alert(`Falha inesperada: ${err?.message || 'Tente novamente.'}`);
    } finally {
      setIsRegistering(false);
    }
  }

  const formatTimer = (sec: number) => `${Math.floor(sec / 60)}:${sec % 60 < 10 ? '0' : ''}${sec % 60}`;

  if (!isMounted || isAuthChecking) {
    return (
      <main className="min-h-screen bg-gray-900 flex items-center justify-center">
        <p className="text-white text-sm font-bold animate-pulse">🚖 Carregando XamaCar...</p>
      </main>
    );
  }

  if (!user) {
    return (
      <main className="min-h-screen bg-gray-900 flex items-center justify-center p-6">
        <div className="bg-white rounded-3xl shadow-2xl p-8 max-w-md w-full space-y-6">
          <div className="text-center">
            <h1 className="text-3xl font-black text-slate-900 placeholder:text-slate-400">🚖 XamaCar</h1>
            <p className="text-xs text-gray-500 uppercase tracking-widest mt-1">Portal Operacional</p>
          </div>

          {authView === 'home' && (
            <div className="space-y-4 pt-2">
              <button onClick={() => setAuthView('login')} className="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold py-4 rounded-2xl shadow-lg cursor-pointer text-base transition-all">
                Entrar
              </button>
              <button onClick={() => setAuthView('register')} className="w-full bg-gray-100 hover:bg-gray-200 text-slate-900 placeholder:text-slate-400 font-bold py-4 rounded-2xl shadow-sm cursor-pointer text-base transition-all border border-gray-200">
                Cadastro
              </button>
            </div>
          )}

          {authView === 'login' && (
            <form onSubmit={handleGeneralLogin} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-gray-600 uppercase mb-1">E-mail, Celular ou CPF</label>
                <input 
                  type="text" 
                  value={loginIdentifier} 
                  onChange={(e) => setLoginIdentifier(e.target.value)} 
                  required 
                  placeholder="Digite seu dado de acesso" 
                  className="w-full px-4 py-3 border rounded-xl text-slate-900 placeholder:text-slate-400 font-medium outline-none focus:ring-2 focus:ring-blue-500 text-sm" 
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-600 uppercase mb-1">Senha</label>
                <input 
                  type="password" 
                  value={loginPassword} 
                  onChange={(e) => setLoginPassword(e.target.value)} 
                  required 
                  placeholder="••••••••" 
                  className="w-full px-4 py-3 border rounded-xl text-slate-900 placeholder:text-slate-400 font-medium outline-none focus:ring-2 focus:ring-blue-500 text-sm" 
                />
              </div>
              <button type="submit" className="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold py-3.5 rounded-xl shadow-lg cursor-pointer text-base">
                Acessar Sistema
              </button>
              <div className="text-center pt-2">
                <button type="button" onClick={() => setAuthView('home')} className="text-gray-500 text-xs font-semibold hover:underline cursor-pointer">
                  ← Voltar ao Início
                </button>
              </div>
            </form>
          )}

          {authView === 'register' && (
            <div>
              {registerSuccessMessage ? (
                <div className="bg-amber-50 border-2 border-amber-300 p-6 rounded-2xl text-center space-y-4">
                  <div className="text-4xl">⏳</div>
                  <h3 className="text-lg font-black text-amber-900">Cadastro Realizado com Sucesso!</h3>
                  <p className="text-xs text-amber-800 font-medium">Seu perfil foi enviado e está <strong>Aguardando Aprovação</strong> da administração da XamaCar.</p>
                  <button onClick={() => { setRegisterSuccessMessage(false); setAuthView('login'); }} className="w-full bg-blue-600 text-white font-bold py-3 rounded-xl text-xs cursor-pointer">
                    Ir para Tela de Login
                  </button>
                </div>
              ) : (
                <form onSubmit={handleRegisterDriver} className="space-y-3">
                  <div>
                    <label className="block text-[11px] font-bold text-gray-600 uppercase mb-0.5">Nome Completo</label>
                    <input type="text" value={regName} onChange={(e) => setRegName(e.target.value)} required placeholder="Ex: João da Silva" className="w-full px-3 py-2.5 border rounded-xl text-xs font-medium outline-none focus:ring-2 focus:ring-blue-500" />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-gray-600 uppercase mb-0.5">E-mail</label>
                    <input type="email" value={regEmail} onChange={(e) => setRegEmail(e.target.value)} required placeholder="joao@email.com" className="w-full px-3 py-2.5 border rounded-xl text-xs font-medium outline-none focus:ring-2 focus:ring-blue-500" />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-gray-600 uppercase mb-0.5">Celular (WhatsApp)</label>
                    <input type="text" value={regPhone} onChange={(e) => setRegPhone(e.target.value)} required placeholder="34991590329" className="w-full px-3 py-2.5 border rounded-xl text-xs font-medium outline-none focus:ring-2 focus:ring-blue-500" />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[11px] font-bold text-gray-600 uppercase mb-0.5">Veículo / Cor</label>
                      <input type="text" value={regVehicleModel} onChange={(e) => setRegVehicleModel(e.target.value)} required placeholder="Onix Prata" className="w-full px-3 py-2.5 border rounded-xl text-xs font-medium outline-none focus:ring-2 focus:ring-blue-500" />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-gray-600 uppercase mb-0.5">Ano</label>
                      <input type="text" value={regVehicleYear} onChange={(e) => setRegVehicleYear(e.target.value)} required placeholder="2022" className="w-full px-3 py-2.5 border rounded-xl text-xs font-medium outline-none focus:ring-2 focus:ring-blue-500" />
                    </div>
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-gray-600 uppercase mb-0.5">Placa</label>
                    <input type="text" value={regVehiclePlate} onChange={(e) => setRegVehiclePlate(e.target.value)} required placeholder="ABC-1234" className="w-full px-3 py-2.5 border rounded-xl text-xs font-medium uppercase outline-none focus:ring-2 focus:ring-blue-500" />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-gray-600 uppercase mb-0.5">Senha de Acesso</label>
                    <input type="password" value={regPassword} onChange={(e) => setRegPassword(e.target.value)} required placeholder="••••••••" className="w-full px-3 py-2.5 border rounded-xl text-xs font-medium outline-none focus:ring-2 focus:ring-blue-500" />
                  </div>
                  <button 
                    type="submit" 
                    disabled={isRegistering}
                    className="w-full bg-emerald-600 hover:bg-emerald-700 disabled:bg-gray-400 text-white font-bold py-3 rounded-xl shadow cursor-pointer text-xs uppercase tracking-wider mt-2"
                  >
                    {isRegistering ? '⏳ Enviando Cadastro...' : 'Finalizar Cadastro'}
                  </button>
                  <div className="text-center pt-2">
                    <button type="button" onClick={() => setAuthView('home')} className="text-gray-500 text-xs font-semibold hover:underline cursor-pointer">
                      ← Voltar ao Início
                    </button>
                  </div>
                </form>
              )}
            </div>
          )}
        </div>
      </main>
    );
  }

  if (user.type === 'admin' && adminSubView === 'selector') {
    return (
      <main className="min-h-screen bg-gray-900 flex items-center justify-center p-6">
        <div className="bg-white rounded-3xl shadow-2xl p-8 max-w-md w-full space-y-6">
          <div className="text-center border-b pb-4">
            <span className="bg-red-100 text-red-800 text-xs font-black px-3 py-1 rounded-full uppercase">Torre de Controle ADM</span>
            <h2 className="text-2xl font-black text-slate-900 placeholder:text-slate-400 mt-2">Olá, {user.name}</h2>
          </div>
          <div className="space-y-4">
            <button onClick={() => setAdminSubView('crm')} className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-extrabold py-4 rounded-2xl shadow-lg transition-all cursor-pointer text-base">📊 Central CRM Profissional</button>
            <button onClick={async () => {
              const { data: diegoDrv } = await requireSupabase()
                .from('drivers')
                .select('*')
                .or('id.eq.1c789eee-7aa8-4929-b728-5c33bfb71d03,email.eq.dieghenr@hotmail.com')
                .maybeSingle();
              setUser((prev: any) => prev ? {
                ...prev,
                id: diegoDrv?.id || '1c789eee-7aa8-4929-b728-5c33bfb71d03',
                name: diegoDrv?.name || 'Diego Henrique da Silva',
                email: diegoDrv?.email || 'dieghenr@hotmail.com',
                phone: diegoDrv?.phone || '34991590329',
                vehicleModel: diegoDrv?.vehicle_model || 'Fiat Palio Attractive 1.4 Branco',
                vehiclePlate: diegoDrv?.vehicle_plate || 'PVW8C38',
                balance: Number(diegoDrv?.balance ?? prev.balance ?? 0)
              } : prev);
              setAdminSubView('driver');
            }} className="w-full bg-blue-600 hover:bg-blue-700 text-white font-extrabold py-4 rounded-2xl shadow-lg transition-all cursor-pointer text-base">🚖 Visualizar Praça de Motoristas</button>
            <button onClick={() => setAdminSubView('change_password')} className="w-full bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold py-3.5 rounded-2xl transition-all cursor-pointer text-sm">🔐 Alterar Senha ADM</button>
          </div>
          <div className="text-center border-t pt-4">
            <button onClick={handleLogout} className="text-red-500 hover:underline text-xs font-bold cursor-pointer">Sair do Painel</button>
          </div>
        </div>
      </main>
    );
  }

  if (user.type === 'admin' && adminSubView === 'change_password') {
    return (
      <main className="min-h-screen bg-gray-900 flex items-center justify-center p-6">
        <div className="bg-white rounded-3xl shadow-2xl p-8 max-w-md w-full space-y-6">
          <h2 className="text-xl font-black text-slate-900 placeholder:text-slate-400 border-b pb-3">🔐 Alterar Senha ADM</h2>
          <form onSubmit={handleChangeAdminPassword} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-gray-600 uppercase mb-1">Nova Senha</label>
              <input type="password" value={newAdminPassword} onChange={(e) => setNewAdminPassword(e.target.value)} required className="w-full px-4 py-3 border rounded-xl" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-600 uppercase mb-1">Confirmar Senha</label>
              <input type="password" value={confirmAdminPassword} onChange={(e) => setConfirmAdminPassword(e.target.value)} required className="w-full px-4 py-3 border rounded-xl" />
            </div>
            <button type="submit" className="w-full bg-indigo-600 text-white font-bold py-3.5 rounded-xl cursor-pointer">Salvar Senha</button>
            <button type="button" onClick={() => setAdminSubView('selector')} className="w-full bg-gray-100 text-gray-700 font-bold py-3 rounded-xl cursor-pointer text-xs">← Voltar</button>
          </form>
        </div>
      </main>
    );
  }

  if (user.type === 'admin' && adminSubView === 'crm') {
    const activeInProgressTrips = crmTrips.filter(t =>
      ['PENDING', 'ACCEPTED', 'ARRIVED', 'IN_PROGRESS'].includes(String(t.status || '').toUpperCase())
    );

    const periodAndDriverFilteredTrips = crmTrips.filter(t => {
      const matchPeriod = isWithinPeriod(t.created_at, crmPeriodFilter);
      const matchDriver =
        crmScopeMode === 'global' ||
        crmSelectedDriver === 'all' ||
        String(t.driver_name || '') === crmSelectedDriver;
      return matchPeriod && matchDriver;
    });

    const completedFilteredTrips = periodAndDriverFilteredTrips.filter(t => t.status === 'COMPLETED');
    const totalRevenue = completedFilteredTrips.reduce((acc, curr) => acc + (Number(curr.fare_amount) || 0), 0);
    const platformEarn =
      feeConfig.activeMode === 'percent'
        ? totalRevenue * (Number(feeConfig.percentFee || 0) / 100)
        : Math.min(totalRevenue, Number(feeConfig.fixedFee || 0) * completedFilteredTrips.length);
    const driverNetEarn = Math.max(0, totalRevenue - platformEarn);

    const filteredDrivers = crmDrivers.filter(d => {
      if (crmScopeMode === 'individual' && crmSelectedDriver !== 'all') {
        const drvName = String(d.name || d.full_name || '');
        if (drvName !== crmSelectedDriver) return false;
      }
      if (driverFilterTab === 'online') return d.is_online && d.is_approved && !d.is_blocked;
      if (driverFilterTab === 'offline') return !d.is_online && d.is_approved && !d.is_blocked;
      if (driverFilterTab === 'pending') return d.is_approved === false;
      if (driverFilterTab === 'blocked') return d.is_blocked === true;
      return true;
    });

    return (
      <main className="min-h-screen bg-gray-100 p-6 pb-16">
        <div className="max-w-6xl mx-auto space-y-6">
          <header className="flex flex-col md:flex-row justify-between items-start md:items-center bg-gray-900 text-white p-6 rounded-3xl shadow-xl gap-4">
            <div>
              <h1 className="text-2xl font-black">📊 Central CRM & Torre Operacional</h1>
              <p className="text-xs text-gray-400 mt-0.5">Corridas em andamento, relatórios individuais/globais e gestão de motoristas</p>
            </div>
            <div className="flex items-center space-x-3">
              <button
                onClick={fetchCrmData}
                className="bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold px-4 py-2.5 rounded-xl cursor-pointer transition-all shadow"
              >
                🔄 Atualizar Dados
              </button>
              <button
                onClick={() => setHideFinancials(!hideFinancials)}
                className="bg-gray-800 hover:bg-gray-700 text-white text-xs font-bold px-4 py-2.5 rounded-xl border border-gray-700 cursor-pointer flex items-center space-x-2 transition-all shadow"
              >
                <span>{hideFinancials ? '🙈 Oculto' : '👁️ Visível'}</span>
              </button>
              <button onClick={() => setAdminSubView('selector')} className="bg-gray-800 hover:bg-gray-700 text-white text-xs font-bold px-4 py-2.5 rounded-xl border border-gray-700 cursor-pointer">
                ← Voltar ao Menu
              </button>
            </div>
          </header>

          <section className="bg-white p-4 rounded-2xl shadow-sm border border-gray-200 flex flex-col lg:flex-row justify-between items-stretch lg:items-center gap-4">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-bold text-gray-500 uppercase mr-1">Visão:</span>
              <button
                onClick={() => { setCrmScopeMode('global'); setCrmSelectedDriver('all'); }}
                className={`px-3 py-1.5 rounded-xl text-xs font-extrabold cursor-pointer ${crmScopeMode === 'global' ? 'bg-indigo-600 text-white' : 'bg-gray-100 text-gray-700'}`}
              >
                🌐 Global (Frota)
              </button>
              <button
                onClick={() => setCrmScopeMode('individual')}
                className={`px-3 py-1.5 rounded-xl text-xs font-extrabold cursor-pointer ${crmScopeMode === 'individual' ? 'bg-indigo-600 text-white' : 'bg-gray-100 text-gray-700'}`}
              >
                🚗 Individual
              </button>
              {crmScopeMode === 'individual' && (
                <select
                  value={crmSelectedDriver}
                  onChange={(e) => setCrmSelectedDriver(e.target.value)}
                  className="bg-indigo-50 border border-indigo-200 text-indigo-900 text-xs font-bold px-3 py-1.5 rounded-xl outline-none"
                >
                  <option value="all">Selecione o Motorista...</option>
                  {crmDrivers.map((drv) => (
                    <option key={drv.id} value={drv.name || ''}>{drv.name || 'Motorista'}</option>
                  ))}
                </select>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-1 bg-gray-100 p-1 rounded-xl">
              {[
                { key: 'day', label: 'Hoje' },
                { key: 'week', label: 'Semanal' },
                { key: 'month', label: 'Mensal' },
                { key: 'year', label: 'Anual' },
                { key: 'all', label: 'Tudo' }
              ].map((p) => (
                <button
                  key={p.key}
                  onClick={() => setCrmPeriodFilter(p.key as any)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-extrabold cursor-pointer ${crmPeriodFilter === p.key ? 'bg-white text-indigo-700 shadow-sm' : 'text-gray-600'}`}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </section>

          <div className="flex space-x-2 bg-white p-2 rounded-2xl shadow-sm border border-gray-200">
            <button onClick={() => setCrmTab('dashboard')} className={`flex-1 py-3 rounded-xl font-extrabold text-xs transition-all cursor-pointer ${crmTab === 'dashboard' ? 'bg-indigo-600 text-white shadow' : 'text-gray-600 hover:bg-gray-50'}`}>
              📈 Visão Geral & Em Andamento ({activeInProgressTrips.length})
            </button>
            <button onClick={() => setCrmTab('drivers')} className={`flex-1 py-3 rounded-xl font-extrabold text-xs transition-all cursor-pointer ${crmTab === 'drivers' ? 'bg-indigo-600 text-white shadow' : 'text-gray-600 hover:bg-gray-50'}`}>
              🚖 Motoristas ({crmDrivers.length})
            </button>
            <button onClick={() => setCrmTab('trips')} className={`flex-1 py-3 rounded-xl font-extrabold text-xs transition-all cursor-pointer ${crmTab === 'trips' ? 'bg-indigo-600 text-white shadow' : 'text-gray-600 hover:bg-gray-50'}`}>
              📋 Relatório de Corridas ({periodAndDriverFilteredTrips.length})
            </button>
            <button onClick={() => setCrmTab('settings')} className={`flex-1 py-3 rounded-xl font-extrabold text-xs transition-all cursor-pointer ${crmTab === 'settings' ? 'bg-indigo-600 text-white shadow' : 'text-gray-600 hover:bg-gray-50'}`}>
              ⚙️ Regras & Cálculo
            </button>
          </div>

          {crmTab === 'dashboard' && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                <div className="bg-white p-6 rounded-3xl shadow-sm border border-gray-200 text-center">
                  <p className="text-xs font-bold text-gray-400 uppercase">Faturamento Bruto</p>
                  <p className="text-2xl font-black text-emerald-600 mt-2">
                    {hideFinancials ? 'R$ ••••••' : `R$ ${totalRevenue.toFixed(2)}`}
                  </p>
                </div>
                <div className="bg-white p-6 rounded-3xl shadow-sm border border-gray-200 text-center">
                  <p className="text-xs font-bold text-gray-400 uppercase">Taxa Plataforma</p>
                  <p className="text-2xl font-black text-indigo-600 mt-2">
                    {hideFinancials ? 'R$ ••••••' : `R$ ${platformEarn.toFixed(2)}`}
                  </p>
                </div>
                <div className="bg-white p-6 rounded-3xl shadow-sm border border-gray-200 text-center">
                  <p className="text-xs font-bold text-gray-400 uppercase">Repasse Motorista</p>
                  <p className="text-2xl font-black text-slate-900 placeholder:text-slate-400 mt-2">
                    {hideFinancials ? 'R$ ••••••' : `R$ ${driverNetEarn.toFixed(2)}`}
                  </p>
                </div>
                <div className="bg-white p-6 rounded-3xl shadow-sm border border-gray-200 text-center">
                  <p className="text-xs font-bold text-gray-400 uppercase">Corridas Concluídas</p>
                  <p className="text-2xl font-black text-blue-600 mt-2">{completedFilteredTrips.length}</p>
                </div>
              </div>

              <div className="bg-white p-6 rounded-3xl shadow-sm border border-gray-200 space-y-4">
                <div className="flex justify-between items-center border-b pb-3">
                  <h3 className="text-lg font-bold text-slate-900 placeholder:text-slate-400">🚦 Corridas em Andamento ({activeInProgressTrips.length})</h3>
                  <span className="text-xs font-bold bg-amber-100 text-amber-800 px-3 py-1 rounded-full">Tempo Real</span>
                </div>

                {activeInProgressTrips.length === 0 ? (
                  <p className="text-sm text-gray-500 py-4 text-center">Nenhuma corrida em andamento ou aguardando motorista no momento.</p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="bg-gray-50 text-gray-500 font-bold border-b">
                          <th className="p-3">Status</th>
                          <th className="p-3">Passageiro</th>
                          <th className="p-3">Motorista</th>
                          <th className="p-3">Origem ➔ Destino</th>
                          <th className="p-3">Valor</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y">
                        {activeInProgressTrips.map((t) => (
                          <tr key={t.id}>
                            <td className="p-3">
                              <span className="px-2.5 py-1 rounded-full font-extrabold text-[10px] bg-blue-100 text-blue-800">
                                {t.status}
                              </span>
                            </td>
                            <td className="p-3 font-bold text-slate-900 placeholder:text-slate-400">{t.passenger_name || 'Passageiro'}</td>
                            <td className="p-3 font-semibold text-indigo-700">{t.driver_name || 'Aguardando aceite'}</td>
                            <td className="p-3 text-gray-600 max-w-xs truncate">{t.origin_address} ➔ {t.destination_address}</td>
                            <td className="p-3 font-black text-emerald-600">R$ {Number(t.fare_amount || 0).toFixed(2)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}

          {crmTab === 'drivers' && (
            <div className="bg-white rounded-3xl shadow-sm p-6 border border-gray-200 space-y-6">
              <div className="flex flex-col md:flex-row justify-between items-start md:items-center border-b pb-4 gap-3">
                <h2 className="text-lg font-bold text-slate-900 placeholder:text-slate-400">🚖 Gerenciamento de Motoristas</h2>
                <div className="flex flex-wrap gap-1 bg-gray-100 p-1.5 rounded-xl text-xs font-bold">
                  <button onClick={() => setDriverFilterTab('all')} className={`px-3 py-1.5 rounded-lg cursor-pointer ${driverFilterTab === 'all' ? 'bg-white shadow text-gray-900' : 'text-gray-500'}`}>Todos</button>
                  <button onClick={() => setDriverFilterTab('online')} className={`px-3 py-1.5 rounded-lg cursor-pointer ${driverFilterTab === 'online' ? 'bg-white shadow text-emerald-600' : 'text-gray-500'}`}>Online</button>
                  <button onClick={() => setDriverFilterTab('offline')} className={`px-3 py-1.5 rounded-lg cursor-pointer ${driverFilterTab === 'offline' ? 'bg-white shadow text-gray-600' : 'text-gray-500'}`}>Offline</button>
                  <button onClick={() => setDriverFilterTab('pending')} className={`px-3 py-1.5 rounded-lg cursor-pointer ${driverFilterTab === 'pending' ? 'bg-white shadow text-amber-600' : 'text-gray-500'}`}>Aguardando</button>
                  <button onClick={() => setDriverFilterTab('blocked')} className={`px-3 py-1.5 rounded-lg cursor-pointer ${driverFilterTab === 'blocked' ? 'bg-white shadow text-red-600' : 'text-gray-500'}`}>Bloqueados</button>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="bg-gray-50 text-gray-500 font-bold border-b">
                      <th className="p-3">Nome / Contato</th>
                      <th className="p-3">Veículo / Placa</th>
                      <th className="p-3">Status</th>
                      <th className="p-3">Saldo / Crédito</th>
                      <th className="p-3 text-right">Ações ADM</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {filteredDrivers.map((d) => {
                      const balance = Number(d.balance || 0);
                      const drvCompleted = crmTrips.filter(tr => tr.status === 'COMPLETED' && tr.driver_name === d.name);
                      const drvRevenue = drvCompleted.reduce((acc, tr) => acc + (Number(tr.fare_amount) || 0), 0);
                      return (
                        <tr key={d.id} className={d.is_blocked ? 'bg-red-50/40' : ''}>
                          <td className="p-3">
                            <p className="font-bold text-slate-900 placeholder:text-slate-400">{d.name || d.full_name || 'Motorista'}</p>
                            <p className="text-[11px] text-gray-500">{d.phone} • {d.email}</p>
                            <p className="text-[10px] text-indigo-600 font-bold mt-0.5">{drvCompleted.length} corridas • {hideFinancials ? 'R$ ••••' : `R$ ${drvRevenue.toFixed(2)}`}</p>
                          </td>
                          <td className="p-3 text-gray-600">{d.vehicle_model || 'Carro'} • <span className="uppercase">{d.vehicle_plate || 'ABC-1234'}</span></td>
                          <td className="p-3 space-x-1">
                            <span className={`px-2 py-0.5 rounded-full font-bold text-[10px] ${d.is_online ? 'bg-emerald-100 text-emerald-800' : 'bg-gray-100 text-gray-600'}`}>{d.is_online ? 'ONLINE' : 'OFFLINE'}</span>
                            <span className={`px-2 py-0.5 rounded-full font-bold text-[10px] ${d.is_approved ? 'bg-blue-100 text-blue-800' : 'bg-amber-100 text-amber-800'}`}>{d.is_approved ? 'APROVADO' : 'PENDENTE'}</span>
                            {d.is_blocked && <span className="px-2 py-0.5 rounded-full font-bold text-[10px] bg-red-100 text-red-800">BLOQUEADO</span>}
                          </td>
                          <td className="p-3 font-bold">
                            <span className={balance < 0 ? 'text-red-600 font-black' : 'text-emerald-600'}>
                              {hideFinancials ? 'R$ ••••••' : `R$ ${balance.toFixed(2)}`}
                            </span>
                          </td>
                          <td className="p-3 text-right space-x-1">
                            {!d.is_approved ? (
                              <button onClick={() => handleApproveDriver(d.id, true)} className="bg-emerald-600 hover:bg-emerald-700 text-white px-2.5 py-1 rounded-lg font-bold cursor-pointer">Aprovar</button>
                            ) : (
                              <button onClick={() => handleApproveDriver(d.id, false)} className="bg-amber-500 hover:bg-amber-600 text-white px-2.5 py-1 rounded-lg font-bold cursor-pointer">Desaprovar</button>
                            )}
                            <button onClick={() => handleToggleBlockDriver(d.id, Boolean(d.is_blocked))} className={`px-2.5 py-1 rounded-lg font-bold text-white cursor-pointer ${d.is_blocked ? 'bg-blue-600' : 'bg-red-600'}`}>
                              {d.is_blocked ? 'Desbloquear' : 'Bloquear'}
                            </button>
                            <button onClick={() => handleUpdateBalance(d.id, balance)} className="bg-indigo-600 hover:bg-indigo-700 text-white px-2.5 py-1 rounded-lg font-bold cursor-pointer">Crédito</button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {crmTab === 'trips' && (
            <div className="bg-white rounded-3xl shadow-sm p-6 border border-gray-200 space-y-4">
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center border-b pb-3 gap-2">
                <h2 className="text-lg font-bold text-slate-900 placeholder:text-slate-400">📋 Relatório de Corridas ({periodAndDriverFilteredTrips.length})</h2>
                <span className="text-xs font-bold text-emerald-700 bg-emerald-50 px-3 py-1 rounded-full">
                  Concluídas no filtro: {completedFilteredTrips.length} • {hideFinancials ? 'R$ ••••••' : `R$ ${totalRevenue.toFixed(2)}`}
                </span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="bg-gray-50 text-gray-500 font-bold border-b">
                      <th className="p-3">Data</th>
                      <th className="p-3">Passageiro</th>
                      <th className="p-3">Origem ➔ Destino</th>
                      <th className="p-3">Motorista</th>
                      <th className="p-3">Valor</th>
                      <th className="p-3">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {periodAndDriverFilteredTrips.map((t) => (
                      <tr key={t.id}>
                        <td className="p-3 text-gray-500 whitespace-nowrap">{t.created_at ? new Date(t.created_at).toLocaleDateString('pt-BR') : '-'}</td>
                        <td className="p-3 font-bold text-slate-900 placeholder:text-slate-400">{t.passenger_name}</td>
                        <td className="p-3 text-gray-600 max-w-xs truncate">{t.origin_address} ➔ {t.destination_address}</td>
                        <td className="p-3 text-gray-600">{t.driver_name || 'Não atribuído'}</td>
                        <td className="p-3 font-bold text-emerald-600">{`R$ ${Number(t.fare_amount || 0).toFixed(2)}`}</td>
                        <td className="p-3"><span className="px-2 py-1 rounded-full font-bold text-[10px] bg-blue-100 text-blue-800">{t.status}</span></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {crmTab === 'settings' && (
            <div className="bg-white rounded-3xl shadow-sm p-6 border border-gray-200 space-y-6">
              <h2 className="text-lg font-bold text-slate-900 placeholder:text-slate-400 border-b pb-2">⚙️ Parâmetros Globais & Lógica de Cálculo</h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-4">
                  <div>
                    <label className="block text-xs font-bold text-gray-600 uppercase mb-1">Preço Atual da Gasolina (R$/litro)</label>
                    <input type="number" step="0.01" value={calcConfig.gasPrice} onChange={(e) => setCalcConfig({...calcConfig, gasPrice: Number(e.target.value)})} className="w-full px-4 py-3 border rounded-xl font-bold" />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-gray-600 uppercase mb-1">Consumo Médio do Veículo (km/l)</label>
                    <input type="number" step="0.1" value={calcConfig.fuelConsumption} onChange={(e) => setCalcConfig({...calcConfig, fuelConsumption: Number(e.target.value)})} className="w-full px-4 py-3 border rounded-xl font-bold" />
                  </div>
                </div>

                <div className="space-y-4">
                  <div>
                    <label className="block text-xs font-bold text-gray-600 uppercase mb-1">Piso Mínimo da Corrida (R$)</label>
                    <input type="number" step="0.50" value={calcConfig.baseFareMinimum} onChange={(e) => setCalcConfig({...calcConfig, baseFareMinimum: Number(e.target.value)})} className="w-full px-4 py-3 border rounded-xl font-bold" />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-gray-600 uppercase mb-1">Deslocamento Padrão de Cálculo (km)</label>
                    <input type="number" step="0.5" value={calcConfig.standardPickupKm} onChange={(e) => setCalcConfig({...calcConfig, standardPickupKm: Number(e.target.value)})} className="w-full px-4 py-3 border rounded-xl font-bold" />
                  </div>
                </div>
              </div>

              <div className="border-t pt-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-base font-extrabold text-slate-900 placeholder:text-slate-400">💳 Créditos do Motorista & Regra de Taxa por Corrida</h3>
                    <p className="text-xs text-gray-500">Saldo mínimo de R$ 1,50 para aceitar corridas. Escolha a taxa ativa (Valor Fixo como padrão principal ou Percentual como padrão secundário).</p>
                  </div>
                  <span className="text-xs font-extrabold px-3 py-1 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200">
                    Saldo Mínimo: R$ 1,50
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-gray-600 uppercase mb-1">Taxa Ativa na Conclusão</label>
                    <select
                      value={feeConfig.activeMode}
                      onChange={(e) => setFeeConfig({ ...feeConfig, activeMode: e.target.value as 'fixed' | 'percent' })}
                      className="w-full px-4 py-3 border rounded-xl font-bold bg-white"
                    >
                      <option value="fixed">Valor Fixo (Padrão Principal)</option>
                      <option value="percent">Percentual % (Padrão Secundário)</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-gray-600 uppercase mb-1">Taxa Fixa Padrão (R$)</label>
                    <input
                      type="number"
                      step="0.10"
                      min="0"
                      value={feeConfig.fixedFee}
                      onChange={(e) => setFeeConfig({ ...feeConfig, fixedFee: Number(e.target.value) })}
                      className="w-full px-4 py-3 border rounded-xl font-bold"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-gray-600 uppercase mb-1">Taxa Percentual Secundária (%)</label>
                    <input
                      type="number"
                      step="0.5"
                      min="0"
                      max="100"
                      value={feeConfig.percentFee}
                      onChange={(e) => setFeeConfig({ ...feeConfig, percentFee: Number(e.target.value) })}
                      className="w-full px-4 py-3 border rounded-xl font-bold"
                    />
                  </div>
                </div>
              </div>
              <button
                onClick={async () => {
                  if (typeof window !== 'undefined') {
                    localStorage.setItem('xamacar_credit_fee_config', JSON.stringify(feeConfig));
                  }
                  try {
                    await requireSupabase()
                      .from('settings')
                      .update({
                        fee_mode: feeConfig.activeMode,
                        fixed_fee: Number(feeConfig.fixedFee),
                        percent_fee: Number(feeConfig.percentFee)
                      })
                      .eq('id', 1);
                  } catch (e) {}
                  alert('Parâmetros e regras de taxa salvos com sucesso!');
                }}
                className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold py-4 rounded-2xl shadow cursor-pointer"
              >
                Salvar Configurações
              </button>
            </div>
          )}
        </div>
      </main>
    );
  }

  const activeMainKm = Number(activeTrip?.distance_km || 3.0);
  const activePickupKm = Number(
    typeof activeTrip?.frozen_pickup_km === 'number' ? activeTrip.frozen_pickup_km : (pickupDistanceKm || 1.7)
  );
  const activeTotalKm = activeMainKm + activePickupKm;
  const activeFare = Number(activeTrip?.fare_amount || 11.49);
  const activeValuePerKm =
    typeof activeTrip?.frozen_value_per_km === 'number'
      ? activeTrip.frozen_value_per_km
      : (activeTotalKm > 0 ? activeFare / activeTotalKm : 2.32);

  return (
    <main className="min-h-screen bg-gray-100 pb-12">
      {cancellationAlert && (
        <div className="fixed inset-0 bg-red-950/95 backdrop-blur-lg z-[9999] flex items-center justify-center p-6 animate-pulse">
          <div className="bg-white rounded-3xl p-8 max-w-sm w-full text-center space-y-5 shadow-2xl border-4 border-red-600">
            <div className="text-7xl">🛑</div>
            <h2 className="text-2xl font-black text-red-700 uppercase tracking-tight">CORRIDA CANCELADA!</h2>
            <p className="text-slate-900 placeholder:text-slate-400 font-bold text-base">{cancellationAlert}</p>
            <button onClick={() => setCancellationAlert(null)} className="w-full bg-red-600 text-white font-black py-4 rounded-2xl cursor-pointer">Entendido / Voltar à Praça</button>
          </div>
        </div>
      )}

      <header className="bg-gray-900 text-white p-4 shadow-lg sticky top-0 z-50">
        <div className="max-w-2xl mx-auto flex justify-between items-center">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 bg-blue-600 rounded-full flex items-center justify-center font-bold text-lg shadow">🚖</div>
            <div>
              <h1 className="font-bold text-base leading-tight">{user.name}</h1>
              <p className="text-xs text-gray-400">{user.vehicleModel || 'Painel Operacional'} • <span className="uppercase">{user.vehiclePlate || 'ADM'}</span></p>
            </div>
          </div>
          <div className="flex items-center space-x-2">
            <button 
              onClick={() => setHideFinancials(!hideFinancials)} 
              className="bg-gray-800 hover:bg-gray-700 text-white text-[11px] font-bold px-3 py-2 rounded-xl border border-gray-700 cursor-pointer flex items-center space-x-1 transition-all shadow"
              title="Ocultar / Exibir Ganhos Hoje e Meu Saldo"
            >
              <span>{hideFinancials ? '🙈' : '👁️'}</span>
            </button>

            {user.type === 'admin' && (
              <button onClick={() => setAdminSubView('selector')} className="bg-indigo-600 text-white text-[11px] font-bold px-3 py-2 rounded-xl cursor-pointer">
                Menu ADM
              </button>
            )}
            <button onClick={toggleOnlineStatus} className={`px-3 py-2 rounded-full text-xs font-black uppercase tracking-wider transition-all flex items-center space-x-1.5 shadow cursor-pointer ${isOnline ? 'bg-emerald-500 text-white' : 'bg-red-600 text-white'}`}>
              <span className={`w-2 h-2 rounded-full ${isOnline ? 'bg-white animate-pulse' : 'bg-gray-300'}`}></span>
              <span>{isOnline ? 'ONLINE' : 'OFFLINE'}</span>
            </button>
            <button onClick={handleLogout} className="text-gray-400 hover:text-white text-xs font-semibold p-1 cursor-pointer">Sair</button>
          </div>
        </div>
      </header>

      <div className="max-w-2xl mx-auto p-4 space-y-6">
        <div className="flex space-x-2 bg-white p-1.5 rounded-2xl shadow-sm border border-gray-200">
          <button
            type="button"
            onClick={() => setDriverViewTab('praca')}
            className={`flex-1 py-2.5 rounded-xl text-xs font-extrabold cursor-pointer transition-all ${driverViewTab === 'praca' ? 'bg-blue-600 text-white shadow' : 'text-gray-600 hover:bg-gray-50'}`}
          >
            🚖 Praça & Corrida
          </button>
          <button
            type="button"
            onClick={() => { setDriverViewTab('reports'); fetchDriverHistory(); }}
            className={`flex-1 py-2.5 rounded-xl text-xs font-extrabold cursor-pointer transition-all ${driverViewTab === 'reports' ? 'bg-blue-600 text-white shadow' : 'text-gray-600 hover:bg-gray-50'}`}
          >
            📊 Meus Ganhos & Histórico
          </button>
        </div>

        {driverViewTab === 'reports' && (
          <section className="bg-white rounded-3xl shadow-lg p-6 border border-gray-200 space-y-5">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center border-b pb-3 gap-2">
              <div>
                <h2 className="text-lg font-black text-slate-900 placeholder:text-slate-400">📊 Meus Ganhos & Corridas</h2>
                <p className="text-xs text-gray-500">Resumo diário, semanal, mensal e anual exclusivo de {user?.name || 'Motorista'}</p>
              </div>
              <button
                type="button"
                onClick={fetchDriverHistory}
                className="bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs font-bold px-3 py-1.5 rounded-xl cursor-pointer"
              >
                🔄 Atualizar
              </button>
            </div>

            <div className="flex flex-wrap gap-1.5 bg-gray-100 p-1.5 rounded-2xl">
              {[
                { key: 'day', label: 'Hoje' },
                { key: 'week', label: 'Semanal' },
                { key: 'month', label: 'Mensal' },
                { key: 'year', label: 'Anual' },
                { key: 'all', label: 'Todas' }
              ].map((item) => (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => setDriverReportPeriod(item.key as any)}
                  className={`flex-1 py-2 px-3 rounded-xl text-xs font-extrabold cursor-pointer transition-all ${driverReportPeriod === item.key ? 'bg-indigo-600 text-white shadow' : 'text-gray-600 hover:bg-white/60'}`}
                >
                  {item.label}
                </button>
              ))}
            </div>

            {(() => {
              const filtered = driverCompletedTrips.filter((t: any) => isWithinPeriod((t.completed_at || t.updated_at || t.created_at), driverReportPeriod));
              const gross = filtered.reduce((acc: number, t: any) => acc + (Number(t.fare_amount) || 0), 0);
              const feePct = Number(feeConfig.percentFee || 0);
              const feeFix = Number(feeConfig.fixedFee || 0);
              const feeTotal = feeConfig.activeMode === 'percent'
                ? gross * (feePct / 100)
                : Math.min(gross, feeFix * filtered.length);
              const netEst = Math.max(0, gross - feeTotal);
              const netLabel = feeConfig.activeMode === 'percent'
                ? `Líquido Est. (${feePct}%)`
                : 'Líquido Est. (Fixo)';
              return (
                <>
                  <div className="grid grid-cols-3 gap-3 text-center">
                    <div className="bg-emerald-50 border border-emerald-200 p-3.5 rounded-2xl">
                      <p className="text-[10px] font-bold text-emerald-800 uppercase">Ganhos Brutos</p>
                      <p className="text-base font-black text-emerald-700 mt-1">
                        {hideFinancials ? '******' : `R$ ${gross.toFixed(2)}`}
                      </p>
                    </div>
                    <div className="bg-indigo-50 border border-indigo-200 p-3.5 rounded-2xl">
                      <p className="text-[10px] font-bold text-indigo-800 uppercase">{netLabel}</p>
                      <p className="text-base font-black text-indigo-700 mt-1">
                        {hideFinancials ? '******' : `R$ ${netEst.toFixed(2)}`}
                      </p>
                    </div>
                    <div className="bg-blue-50 border border-blue-200 p-3.5 rounded-2xl">
                      <p className="text-[10px] font-bold text-blue-800 uppercase">Corridas</p>
                      <p className="text-base font-black text-blue-700 mt-1">{filtered.length}</p>
                    </div>
                  </div>

                  {filtered.length === 0 ? (
                    <p className="text-center text-xs text-gray-500 py-6">Nenhuma corrida concluída neste período.</p>
                  ) : (
                    <div className="space-y-2.5 max-h-96 overflow-y-auto pr-1">
                      {filtered.map((trip: any) => (
                        <div key={trip.id} className="p-3.5 rounded-2xl border bg-gray-50/70 flex justify-between items-center gap-3 text-xs">
                          <div className="space-y-0.5 min-w-0">
                            <p className="font-bold text-slate-900 placeholder:text-slate-400 truncate">
                              {trip.passenger_name || 'Passageiro'} • <span className="text-gray-400 font-normal">{trip.created_at ? new Date(trip.created_at).toLocaleString('pt-BR') : ''}</span>
                            </p>
                            <p className="text-gray-600 truncate">📍 {trip.origin_address}</p>
                            <p className="text-gray-600 truncate">🏁 {trip.destination_address}</p>
                          </div>
                          <div className="text-right shrink-0">
                            <p className="font-black text-emerald-600 text-sm">R$ {Number(trip.fare_amount || 0).toFixed(2)}</p>
                            <p className="text-[10px] text-gray-400">{Number(trip.distance_km || 0).toFixed(1)} km</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </>
              );
            })()}
          </section>
        )}

        <section className="bg-white p-4 rounded-2xl shadow-sm border border-gray-200 flex justify-between items-center">
          <div>
            <p className="text-xs font-bold text-gray-700">📍 Raio Máximo de Chamadas</p>
            <p className="text-[10px] text-gray-400">Filtrar solicitações por distância</p>
          </div>
          <select value={maxRadiusKm} onChange={(e) => setMaxRadiusKm(Number(e.target.value))} className="bg-blue-50 text-blue-900 font-extrabold text-xs px-3 py-2 rounded-xl border border-blue-200 outline-none cursor-pointer">
            <option value={1.0}>Até 1,0 km</option>
            <option value={2.0}>Até 2,0 km</option>
            <option value={5.0}>Até 5,0 km</option>
            <option value={10.0}>Até 10,0 km</option>
            <option value={99.0}>Sem limite (Todos)</option>
          </select>
        </section>

        <section className="grid grid-cols-3 gap-3">
          <div className="bg-white p-4 rounded-2xl shadow-sm border border-gray-200 text-center">
            <p className="text-[10px] font-bold text-gray-400 uppercase">Ganhos Hoje</p>
            <p className="text-base sm:text-lg font-black text-emerald-600 mt-0.5 whitespace-nowrap">
              {hideFinancials ? 'R$ ••••••' : `R$ ${todayEarnings.toFixed(2)}`}
            </p>
          </div>
          <div className="bg-white p-4 rounded-2xl shadow-sm border border-gray-200 text-center">
            <p className="text-[10px] font-bold text-gray-400 uppercase">Corridas</p>
            <p className="text-base sm:text-lg font-black text-slate-900 mt-0.5 whitespace-nowrap">{completedTripsCount}</p>
          </div>
          <div className="bg-white p-4 rounded-2xl shadow-sm border border-gray-200 text-center">
            <p className="text-[10px] font-bold text-gray-400 uppercase">Meu Saldo</p>
            <p className={`text-base sm:text-lg font-black mt-0.5 whitespace-nowrap ${Number(user.balance || 0) < 0 ? 'text-red-600' : 'text-indigo-600'}`}>
              {hideFinancials ? 'R$ ••••••' : `R$ ${Number(user.balance || 0).toFixed(2)}`}
            </p>
          </div>
        </section>

        {activeTrip ? (
          <section className="bg-white rounded-3xl shadow-xl p-6 border-t-8 border-blue-600 space-y-5">
            <div className="flex justify-between items-start border-b pb-3">
              <div>
                <span className="bg-blue-100 text-blue-800 text-xs font-black px-3 py-1 rounded-full uppercase">Etapa: {activeTrip.status}</span>
                <h2 className="text-xl font-bold text-slate-900 placeholder:text-slate-400 mt-2">Passageiro: {activeTrip.passenger_name || 'Passageiro'}</h2>
                <p className="text-xs text-amber-600 font-bold mt-1">⭐ Avaliação do Passageiro: 5.0</p>
              </div>
              <div className="text-right">
                <p className="text-xs text-gray-400 uppercase font-bold">Valor Total</p>
                <p className="text-2xl font-black text-emerald-600">
                  {`R$ ${activeFare.toFixed(2)}`}
                </p>
              </div>
            </div>

            <div className="space-y-2 bg-gray-50 p-4 rounded-2xl border text-sm">
              <p className="text-gray-700">📍 <strong>Origem (Embarque):</strong> {activeTrip.origin_address}</p>
              <p className="text-gray-700">🏁 <strong>Destino:</strong> {activeTrip.destination_address}</p>
            </div>

            <div className="grid grid-cols-2 gap-3 bg-indigo-900 text-white p-4 rounded-2xl text-center">
              <div>
                <p className="text-[10px] font-bold uppercase text-indigo-200">Total KM (Emb + Dest)</p>
                <p className="text-xl font-black text-white">{activeTotalKm.toFixed(1)} km</p>
              </div>
              <div>
                <p className="text-[10px] font-bold uppercase text-indigo-200">Valor / KM</p>
                <p className="text-xl font-black text-emerald-400">R$ {activeValuePerKm.toFixed(2)}</p>
              </div>
            </div>

            {activeTrip.status === 'ACCEPTED' && (
              <div className="space-y-3">
                <button type="button" onClick={() => setGpsChooserTarget('origin')} className="block w-full bg-blue-600 hover:bg-blue-700 text-white font-extrabold text-center py-4 rounded-2xl text-lg shadow-lg cursor-pointer">
                  🧭 Ir ao Passageiro (Abrir GPS)
                </button>
                {activeTrip.step_state === 'NAVIGATING_TO_PICKUP' && (
                  <button onClick={handleArrivedAtOrigin} className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold py-4 rounded-2xl text-lg shadow-lg cursor-pointer">
                    🙋‍♂️ Iniciar Embarque (Motorista Chegou)
                  </button>
                )}
                <button onClick={handleDriverCancelActiveTrip} className="w-full bg-gray-200 hover:bg-gray-300 text-gray-700 font-bold py-3 rounded-xl text-sm cursor-pointer">
                  ❌ Cancelar Corrida (Motorista)
                </button>
              </div>
            )}

            {activeTrip.status === 'ARRIVED' && (
              <div className="space-y-3 text-center">
                <div className="bg-amber-50 p-4 rounded-2xl border border-amber-300">
                  <p className="text-xs font-bold text-amber-700 uppercase mb-1">⏱️ Tempo de Espera de Embarque</p>
                  <p className="text-4xl font-black text-amber-900 font-mono">{formatTimer(timerSeconds)}</p>
                </div>
                <button onClick={handleStartTrip} className="w-full bg-blue-600 hover:bg-blue-700 text-white font-extrabold py-4 rounded-2xl text-lg shadow-lg cursor-pointer">
                  ▶️ Iniciar Viagem (GPS Destino)
                </button>
                <button onClick={handleDriverCancelActiveTrip} className="w-full bg-gray-200 hover:bg-gray-300 text-gray-700 font-bold py-3 rounded-xl text-sm cursor-pointer">
                  ❌ Cancelar Corrida (Motorista)
                </button>
              </div>
            )}

            {activeTrip.status === 'IN_PROGRESS' && (
              <div className="space-y-3">
                <button type="button" onClick={() => setGpsChooserTarget('destination')} className="block w-full bg-blue-600 hover:bg-blue-700 text-white text-center font-bold py-3 rounded-xl text-sm cursor-pointer">
                  🧭 Navegar para o Destino (GPS)
                </button>
                <button onClick={handleCompleteTrip} className="w-full bg-red-600 hover:bg-red-700 text-white font-extrabold py-4 rounded-2xl text-lg shadow-lg cursor-pointer">
                  🏁 Finalizar Corrida
                </button>
                <button onClick={handleDriverCancelActiveTrip} className="w-full bg-gray-200 hover:bg-gray-300 text-gray-700 font-bold py-3 rounded-xl text-sm cursor-pointer">
                  ❌ Cancelar Corrida (Motorista)
                </button>
              </div>
            )}

            {resumeLoadFailed && (
              <div className="bg-amber-950/90 border border-amber-500/60 text-amber-100 rounded-2xl p-3.5 flex items-center justify-between gap-3 shadow-lg">
                <span className="text-xs font-bold">
                  Falha ao carregar dados após voltar do segundo plano.
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setResumeLoadFailed(false);
                    if (typeof window !== 'undefined') window.location.reload();
                  }}
                  className="bg-amber-500 hover:bg-amber-400 text-slate-950 font-black px-3.5 py-2 rounded-xl text-xs shrink-0 cursor-pointer"
                >
                  🔄 Recarregar
                </button>
              </div>
            )}

            {gpsChooserTarget && (
              <div className="bg-slate-900 text-white border border-slate-700 rounded-2xl p-4 space-y-3 shadow-xl">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-black uppercase tracking-wide text-blue-300">
                    🧭 Escolher App de Navegação ({gpsChooserTarget === 'origin' ? 'Passageiro' : 'Destino'})
                  </span>
                  <button
                    type="button"
                    onClick={() => setGpsChooserTarget(null)}
                    className="text-xs text-slate-400 hover:text-white font-bold px-2 py-1 cursor-pointer"
                  >
                    Fechar
                  </button>
                </div>
                                                                <div className="grid grid-cols-2 gap-2.5">
                  <a
                    href={getNavigationUrlForApp('maps', gpsChooserTarget)}
                    onClick={() => {
                      if (gpsChooserTarget === 'origin' && activeTrip?.status === 'ACCEPTED') {
                        setActiveTrip((prev: any) => prev ? { ...prev, step_state: 'NAVIGATING_TO_PICKUP' } : prev);
                      }
                      setTimeout(() => setGpsChooserTarget(null), 250);
                    }}
                    className="bg-blue-600 hover:bg-blue-500 text-white font-extrabold py-3 px-3 rounded-xl text-xs shadow cursor-pointer text-center block"
                  >
                    🗺️ Google Maps (Rota)
                  </a>
                  <a
                    href={getNavigationUrlForApp('waze', gpsChooserTarget)}
                    onClick={() => {
                      if (gpsChooserTarget === 'origin' && activeTrip?.status === 'ACCEPTED') {
                        setActiveTrip((prev: any) => prev ? { ...prev, step_state: 'NAVIGATING_TO_PICKUP' } : prev);
                      }
                      setTimeout(() => setGpsChooserTarget(null), 250);
                    }}
                    className="bg-cyan-600 hover:bg-cyan-500 text-white font-extrabold py-3 px-3 rounded-xl text-xs shadow cursor-pointer text-center block"
                  >
                    🚗 Waze (Rota)
                  </a>
                </div>
              </div>
            )}

            {['ACCEPTED', 'ARRIVED', 'IN_PROGRESS'].includes(String(activeTrip.status || '').toUpperCase()) && (
              <div className="bg-slate-50 border border-slate-200 rounded-2xl p-3.5 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-black text-slate-800 uppercase">💬 Chat Motorista ↔ Passageiro (Telegram)</span>
                  <span className="text-[11px] text-slate-500 font-semibold">{tripMessages.length} msg</span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {['Cheguei no ponto de embarque', 'Estou a 2 minutos', 'Aguardando na frente', 'Trânsito lento, já estou a caminho'].map((chip) => (
                    <button key={chip} type="button" disabled={isSendingChat} onClick={() => handleSendTripChat(chip)} className="text-[11px] font-bold bg-white hover:bg-blue-50 text-slate-700 hover:text-blue-700 border border-slate-200 px-2.5 py-1 rounded-full transition-colors cursor-pointer">
                      {chip}
                    </button>
                  ))}
                </div>
                <div className="max-h-40 overflow-y-auto space-y-1.5 bg-white border border-slate-100 rounded-xl p-2.5">
                  {tripMessages.length === 0 ? (
                    <p className="text-xs text-slate-400 text-center py-2">Nenhuma mensagem na corrida ainda. Use um atalho ou escreva abaixo.</p>
                  ) : (
                    tripMessages.map((m: any) => {
                      const isDriver = m.sender_role === 'driver';
                      return (
                        <div key={m.id} className={`flex flex-col ${isDriver ? 'items-end' : 'items-start'}`}>
                          <span className="text-[10px] font-bold text-slate-400 px-1">{isDriver ? (m.sender_name || 'Motorista') : (m.sender_name || 'Passageiro')}</span>
                          <div className={`max-w-[85%] px-3 py-1.5 rounded-2xl text-xs font-medium ${isDriver ? 'bg-blue-600 text-white' : 'bg-emerald-100 text-emerald-950'}`}>
                            {m.message}
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
                <div className="flex gap-2">
                  <input type="text" value={chatInput} onChange={(e) => setChatInput(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); handleSendTripChat(); } }} placeholder="Digite uma mensagem para o passageiro..." className="flex-1 px-3 py-2 text-xs border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500" />
                  <button type="button" disabled={isSendingChat || !chatInput.trim()} onClick={() => handleSendTripChat()} className="bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-extrabold px-4 py-2 rounded-xl cursor-pointer">
                    {isSendingChat ? '...' : 'Enviar'}
                  </button>
                </div>
                {chatNotice && <p className="text-[11px] font-semibold text-slate-600">{chatNotice}</p>}
              </div>
            )}

            {activeTrip.status === 'COMPLETED' && (
              <div className="space-y-5 text-center py-2">
                <div className="bg-emerald-100 p-6 rounded-3xl border-2 border-emerald-400">
                  <p className="text-xs font-bold text-emerald-800 uppercase">Cobrar do Passageiro</p>
                  <h3 className="text-4xl font-black text-emerald-700 mt-2">
                    {`R$ ${activeFare.toFixed(2)}`}
                  </h3>
                </div>

                <div className="bg-gray-50 p-4 rounded-2xl border space-y-2">
                  <p className="text-sm font-bold text-gray-700">Avalie o passageiro ({activeTrip.passenger_name}):</p>
                  <div className="flex justify-center space-x-2">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button key={star} onClick={() => setPassengerRating(star)} className={`text-3xl ${star <= passengerRating ? 'text-yellow-400' : 'text-gray-300'}`}>★</button>
                    ))}
                  </div>
                </div>

                <button onClick={handleSavePassengerRating} className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-extrabold py-4 rounded-2xl shadow cursor-pointer">
                  ✨ Concluir e Voltar para a Praça
                </button>
              </div>
            )}
          </section>
        ) : (
          isOnline && (
            <section className="bg-white rounded-3xl shadow-lg p-6 space-y-4">
              <div className="flex justify-between items-center border-b pb-3">
                <h2 className="text-lg font-bold text-slate-900 placeholder:text-slate-400">Corridas Disponíveis na Praça</h2>
                <span className="text-xs font-bold bg-blue-100 text-blue-700 px-3 py-1 rounded-full">{pendingTrips.length} chamadas</span>
              </div>
              {Number(user?.balance ?? 0) < Number(feeConfig?.minBalance ?? 1.5) ? (
                <div className="text-center py-7 px-4 space-y-2 bg-amber-50 border border-amber-200 rounded-2xl">
                  <div className="text-3xl">⚠️</div>
                  <p className="text-amber-900 font-extrabold text-sm">
                    Saldo insuficiente para receber corridas (mínimo R$ {Number(feeConfig?.minBalance ?? 1.5).toFixed(2).replace('.', ',')}).
                  </p>
                  <p className="text-amber-800 text-xs font-medium">
                    Seu saldo atual é R$ {Number(user?.balance ?? 0).toFixed(2).replace('.', ',')}. Recomendamos carregar o saldo para voltar a receber solicitações.
                  </p>
                </div>
              ) : pendingTrips.length === 0 ? (
                <div className="text-center py-8 space-y-2">
                  <div className="text-3xl">🔍</div>
                  <p className="text-gray-500 font-medium text-sm">Aguardando solicitações no leilão...</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {pendingTrips.map((trip) => {
                    const mainKm = Number(trip.distance_km || 3.0);
                    const pickupKm = driverLocation && trip.origin_lat && trip.origin_lon 
                      ? getDistanceKm(driverLocation.lat, driverLocation.lon, trip.origin_lat, trip.origin_lon)
                      : 1.7;
                    const estimatedPickupMin = Math.ceil(pickupKm * 2.5);
                    const totKm = mainKm + pickupKm;
                    const fare = Number(trip.fare_amount || 11.49);
                    const valPerKm = totKm > 0 ? fare / totKm : 2.0;

                    return (
                      <div key={trip.id} className="border-2 border-gray-100 hover:border-blue-200 rounded-2xl p-5 space-y-4 bg-gray-50/50 shadow-sm">
                        <div className="flex justify-between items-start">
                          <div>
                            <p className="text-xs text-gray-400 uppercase font-bold">Passageiro</p>
                            <p className="text-base font-bold text-slate-900 placeholder:text-slate-400">{trip.passenger_name}</p>
                            <p className="text-xs text-amber-600 font-bold mt-0.5">⭐ Avaliação: 5.0</p>
                          </div>
                          <div className="text-right">
                            <p className="text-xs text-gray-400 uppercase font-bold">Valor</p>
                            <p className="text-xl font-black text-emerald-600">
                              {`R$ ${fare.toFixed(2)}`}
                            </p>
                          </div>
                        </div>

                        <div className="bg-blue-50 border border-blue-200 p-3 rounded-xl flex justify-between items-center text-xs">
                          <span className="font-bold text-blue-900">📍 Distância até Embarque:</span>
                          <span className="font-black text-blue-700">{pickupKm.toFixed(1)} km (~{estimatedPickupMin} min)</span>
                        </div>

                        <div className="space-y-1 bg-white p-3 rounded-xl border text-sm">
                          <p className="text-gray-700">📍 <strong>Origem:</strong> {trip.origin_address}</p>
                          <p className="text-gray-700">🏁 <strong>Destino:</strong> {trip.destination_address}</p>
                        </div>

                        <div className="grid grid-cols-2 gap-2 bg-indigo-900 text-white p-3 rounded-xl text-center">
                          <div>
                            <p className="text-[10px] font-bold uppercase text-indigo-200">Total Est. (Emb + Dest)</p>
                            <p className="text-base font-black">{totKm.toFixed(1)} km</p>
                          </div>
                          <div>
                            <p className="text-[10px] font-bold uppercase text-indigo-200">Valor / km</p>
                            <p className="text-base font-black text-emerald-400">R$ {valPerKm.toFixed(2)}</p>
                          </div>
                        </div>

                        <div className="grid grid-cols-2 gap-2">
                          <button onClick={() => handleAcceptTrip(trip.id)} className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold py-3.5 rounded-xl text-sm cursor-pointer shadow">
                            ✅ Aceitar
                          </button>
                          <button onClick={() => handleRejectTrip(trip.id)} className="w-full bg-gray-200 hover:bg-gray-300 text-gray-700 font-bold py-3.5 rounded-xl text-sm cursor-pointer">
                            ❌ Recusar
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          )
        )}
      </div>
    </main>
  );
}