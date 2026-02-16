# Migraciones Pendientes - Dashboard Nutrición y Menús

## Problema 1: Dashboard de Nutrición muestra 0 en todo

**Solución**: Corregidas las consultas en el código (ya aplicado en `page.tsx`)

## Problema 2: Menús desde app móvil no llegan a web

**Solución**: Ejecutar esta migración en Supabase SQL Editor

```sql
-- Nuclear fix for menu selections RLS - ensure players can insert from mobile app

-- Drop all existing policies
DROP POLICY IF EXISTS "Users can view menu selections in their org" ON public.player_menu_selections;
DROP POLICY IF EXISTS "Players can manage their own menu selections" ON public.player_menu_selections;
DROP POLICY IF EXISTS "Nutritionists and Adms can manage all menu selections" ON public.player_menu_selections;
DROP POLICY IF EXISTS "Nutritionists, Doctors and Admins can manage all menu selections" ON public.player_menu_selections;

-- Disable RLS temporarily
ALTER TABLE public.player_menu_selections DISABLE ROW LEVEL SECURITY;

-- Re-enable RLS
ALTER TABLE public.player_menu_selections ENABLE ROW LEVEL SECURITY;

-- Create simple policy for players to manage their own selections
CREATE POLICY "Players can manage their own selections"
ON public.player_menu_selections
FOR ALL
TO authenticated
USING (
    player_id IN (
        SELECT id FROM public.players WHERE user_id = auth.uid()
    )
)
WITH CHECK (
    player_id IN (
        SELECT id FROM public.players WHERE user_id = auth.uid()
    )
);

-- Create policy for nutritionists/admins/doctors to manage all
CREATE POLICY "Staff can manage all menu selections"
ON public.player_menu_selections
FOR ALL
TO authenticated
USING (
    EXISTS (
        SELECT 1 FROM public.organization_members 
        WHERE user_id = auth.uid() 
        AND role IN ('owner', 'admin', 'nutricionista', 'medico')
    )
)
WITH CHECK (
    EXISTS (
        SELECT 1 FROM public.organization_members 
        WHERE user_id = auth.uid() 
        AND role IN ('owner', 'admin', 'nutricionista', 'medico')
    )
);

-- Create read policy for all org members
CREATE POLICY "Org members can view selections"
ON public.player_menu_selections
FOR SELECT
TO authenticated
USING (
    organization_id IN (
        SELECT organization_id FROM public.organization_members 
        WHERE user_id = auth.uid()
    )
);
```

## Pasos para aplicar

1. Ve a [Supabase Dashboard](https://supabase.com/dashboard)
2. Selecciona tu proyecto
3. Ve a **SQL Editor**
4. Crea una nueva query
5. Pega el SQL de arriba
6. Click en **Run**

## Verificación

Después de ejecutar:

1. **Dashboard de Nutrición**: Recarga la página `/nutrition` - deberías ver las cifras reales
2. **Menús Móviles**: Pide a un jugador que seleccione un menú desde la app móvil
3. **Web Dashboard**: Ve a `/nutrition/menus` y verifica que aparecen las selecciones

## Cambios realizados

### Dashboard Nutrición (`page.tsx`)

- ✅ Corregidas consultas de pautas activas (filtra por fecha correctamente)
- ✅ Cálculo real de hidratación promedio
- ✅ Gráfica con datos de últimos 7 días
- ✅ Filtrado en servidor (no usa `.or()` problemático)

### Menús RLS

- ✅ Políticas simplificadas sin verificación circular
- ✅ Jugadores pueden insertar desde móvil sin problemas
- ✅ Staff puede ver y gestionar todos los menús
- ✅ Trigger automático para `organization_id` (ya existía)
