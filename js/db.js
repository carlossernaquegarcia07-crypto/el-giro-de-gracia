import { CONFIG } from './config.js';

const supabase = window.supabase.createClient(CONFIG.SUPABASE_URL, CONFIG.SUPABASE_ANON_KEY);

export async function fetchGameState() {
  const { data, error } = await supabase
    .from('sorteo_estado')
    .select('*')
    .eq('id', 1)
    .single();

  if (error) throw error;
  return data;
}

export async function updateGameState(newState) {
  const { error } = await supabase
    .from('sorteo_estado')
    .update({
      participantes: newState.participantes,
      faltan_por_girar: newState.faltan_por_girar,
      disponibles_en_ruleta: newState.disponibles_en_ruleta,
      asignaciones: newState.asignaciones,
      updated_at: new Date().toISOString()
    })
    .eq('id', 1);

  if (error) throw error;
}

export function subscribeToChanges(onChangeCallback) {
  supabase
    .channel('cambios-sorteo')
    .on(
      'postgres_changes',
      { event: 'UPDATE', schema: 'public', table: 'sorteo_estado', filter: 'id=eq.1' },
      (payload) => onChangeCallback(payload.new)
    )
    .subscribe();
}