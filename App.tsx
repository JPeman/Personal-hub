import React, { useEffect, useState } from 'react';
import { Alert, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { StatusBar } from 'expo-status-bar';

type Task = { id: string; title: string; done: boolean };
type Expense = { id: string; title: string; amount: number; date: string };
type Workflow = { id: string; title: string; description: string };
type Data = { tasks: Task[]; expenses: Expense[]; workflows: Workflow[] };
type Tab = 'Inicio' | 'Tareas' | 'Finanzas' | 'Workflows';
const key = 'personal-hub-v1';
const initial: Data = { tasks: [], expenses: [], workflows: [] };
const colors = { bg: '#F3F4F0', ink: '#172D28', muted: '#64736D', white: '#FFFFFF', green: '#135B48', lime: '#D5F47A', line: '#E1E6DE' };
const currency = new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR' });
const today = () => new Date().toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric' });
const monthKey = (d: Date) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
const dateKey = (d: Date) => monthKey(d) + '-' + String(d.getDate()).padStart(2, '0');
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const symbols: Record<Tab,string> = { Inicio: '⌂', Tareas: '✓', Finanzas: '€', Workflows: '⌘' };

function Hub() {
  const [data, setData] = useState<Data>(initial);
  const [ready, setReady] = useState(false);
  const [storageError, setStorageError] = useState('');
  const [tab, setTab] = useState<Tab>('Inicio');
  const [editor, setEditor] = useState<null | 'task' | 'expense' | 'workflow'>(null);
  const [title, setTitle] = useState('');
  const [detail, setDetail] = useState('');
  const [error, setError] = useState('');
  useEffect(() => {
    let alive = true;
    AsyncStorage.getItem(key).then(raw => {
      if (!alive) return;
      if (raw) {
        const saved = JSON.parse(raw);
        if (!Array.isArray(saved.tasks) || !Array.isArray(saved.expenses) || !Array.isArray(saved.workflows)) throw Error('Datos no válidos');
        setData(saved);
      }
    }).catch(() => { if (alive) setStorageError('No se pudieron leer tus datos. Reinicia la aplicación antes de guardar.'); })
      .finally(() => { if (alive) setReady(true); });
    return () => { alive = false; };
  }, []);
  useEffect(() => {
    if (ready && !storageError) AsyncStorage.setItem(key, JSON.stringify(data)).catch(() => setStorageError('No se pudieron guardar los cambios en el dispositivo.'));
  }, [data, ready, storageError]);
  const pending = data.tasks.filter(t => !t.done).length;
  const monthExpenses = data.expenses.filter(e => e.date.startsWith(monthKey(new Date())));
  const spent = monthExpenses.reduce((sum, e) => sum + e.amount, 0);
  const completion = data.tasks.length ? Math.round((data.tasks.length - pending) / data.tasks.length * 100) : 0;
  const open = (kind: 'task' | 'expense' | 'workflow') => { setTitle(''); setDetail(''); setError(''); setEditor(kind); };
  const submit = () => {
    if (!title.trim()) { setError('Escribe un nombre.'); return; }
    const clean = title.trim(), id = uid();
    if (editor === 'task') setData(d => ({ ...d, tasks: [{ id, title: clean, done: false }, ...d.tasks] }));
    if (editor === 'expense') {
      const amount = Number(detail.trim().replace(',', '.'));
      if (!Number.isFinite(amount) || amount <= 0 || !/^\d+([.,]\d{1,2})?$/.test(detail.trim())) { setError('Introduce un importe válido, con hasta dos decimales.'); return; }
      setData(d => ({ ...d, expenses: [{ id, title: clean, amount, date: dateKey(new Date()) }, ...d.expenses] }));
    }
    if (editor === 'workflow') setData(d => ({ ...d, workflows: [{ id, title: clean, description: detail.trim() }, ...d.workflows] }));
    setEditor(null);
  };
  const remove = (kind: keyof Data, id: string) => {
    const action = () => setData(d => ({ ...d, [kind]: d[kind].filter(x => x.id !== id) }));
    if (Platform.OS === 'web') { if (window.confirm('¿Eliminar este elemento?')) action(); }
    else Alert.alert('Eliminar elemento', 'Esta acción no se puede deshacer.', [{ text: 'Cancelar', style: 'cancel' }, { text: 'Eliminar', style: 'destructive', onPress: action }]);
  };
  const toggle = (id: string) => setData(d => ({ ...d, tasks: d.tasks.map(t => t.id === id ? { ...t, done: !t.done } : t) }));
  const taskRow = (t: Task) => <View style={s.item} key={t.id}>
    <Pressable accessibilityRole="checkbox" accessibilityState={{checked:t.done}} onPress={() => toggle(t.id)} style={s.taskAction}>
      <View style={[s.check,t.done && s.checked]}><Text style={s.checkText}>{t.done ? '✓' : ''}</Text></View>
      <Text style={[s.itemTitle,t.done && s.done]}>{t.title}</Text>
    </Pressable>
    <Pressable accessibilityLabel={'Eliminar ' + t.title} onPress={() => remove('tasks',t.id)} hitSlop={8}><Text style={s.remove}>×</Text></Pressable>
  </View>;
  const expenseRow = (e: Expense) => <View style={s.item} key={e.id}>
    <View style={s.expenseIcon}><Text style={s.expenseSymbol}>€</Text></View>
    <View style={s.flex}><Text style={s.itemTitle}>{e.title}</Text><Text style={s.caption}>{e.date.split('-').reverse().join('/')}</Text></View>
    <Text style={s.amount}>{currency.format(e.amount)}</Text>
    <Pressable accessibilityLabel={'Eliminar ' + e.title} onPress={() => remove('expenses',e.id)} hitSlop={8}><Text style={s.remove}>×</Text></Pressable>
  </View>;
  const section = (name:string, action?:()=>void, label='Ver todo') => <View style={s.sectionHead}><Text style={s.sectionTitle}>{name}</Text>{action && <Pressable onPress={action}><Text style={s.link}>{label} ›</Text></Pressable>}</View>;
  const empty = (message:string) => <Text style={s.empty}>{message}</Text>;
  return <SafeAreaView style={s.safe} edges={['top','bottom']}>
    <StatusBar style="dark" />
    <View style={s.header}><View style={s.brandRow}><View style={s.logo}><Text style={s.logoText}>h.</Text></View><Text style={s.brand}>personal hub</Text></View><View style={s.local}><View style={s.dot}/><Text style={s.localText}>Local</Text></View></View>
    {storageError ? <Text style={s.warning}>{storageError}</Text> : null}
    <ScrollView contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
      <Text style={s.date}>{today()}</Text>
      <Text style={s.heading}>{tab === 'Inicio' ? 'Tu día, en orden.' : tab}</Text>
      {tab === 'Inicio' && <>
        <View style={s.hero}><Text style={s.heroLabel}>Gasto de este mes</Text><Text style={s.heroValue}>{currency.format(spent)}</Text><View style={s.heroBottom}><Text style={s.heroSmall}>{monthExpenses.length} movimientos</Text><Pressable style={s.heroButton} onPress={() => open('expense')}><Text style={s.heroButtonText}>+ Gasto</Text></Pressable></View></View>
        <View style={s.metrics}>
          <Pressable style={s.metric} onPress={() => setTab('Tareas')}><Text style={s.metricLabel}>Por hacer</Text><Text style={s.metricNum}>{pending}</Text><View style={s.track}><View style={[s.fill,{width:completion+'%'}]}/></View><Text style={s.caption}>{completion}% completado</Text></Pressable>
          <Pressable style={s.metric} onPress={() => setTab('Workflows')}><Text style={s.metricLabel}>Workflows</Text><Text style={s.metricNum}>{data.workflows.length}</Text><Text style={s.caption}>Borradores locales</Text><Text style={s.caption}>Sin conexión remota</Text></Pressable>
        </View>
        {section('Próximas tareas',() => setTab('Tareas'))}
        <View style={s.panel}>{data.tasks.filter(t=>!t.done).slice(0,3).map(taskRow)}{pending===0 && empty('No tienes tareas pendientes.')}<Pressable onPress={()=>open('task')} style={s.addInline}><Text style={s.link}>+ Nueva tarea</Text></Pressable></View>
        {section('Últimos gastos',() => setTab('Finanzas'))}
        <View style={s.panel}>{data.expenses.slice(0,3).map(expenseRow)}{data.expenses.length===0 && empty('Aún no has registrado gastos.')}</View>
      </>}
      {tab === 'Tareas' && <>
        <Text style={s.subheading}>{pending} pendientes · {data.tasks.length-pending} completadas</Text>
        <Pressable style={s.primary} onPress={()=>open('task')}><Text style={s.primaryText}>+ Nueva tarea</Text></Pressable>
        {section('Pendientes')}<View style={s.panel}>{data.tasks.filter(t=>!t.done).map(taskRow)}{!pending && empty('No tienes tareas pendientes.')}</View>
        {section('Completadas')}<View style={s.panel}>{data.tasks.filter(t=>t.done).map(taskRow)}{data.tasks.length===pending && empty('Todavía no hay tareas completadas.')}</View>
      </>}
      {tab === 'Finanzas' && <>
        <View style={s.hero}><Text style={s.heroLabel}>Gasto de este mes</Text><Text style={s.heroValue}>{currency.format(spent)}</Text><View style={s.heroBottom}><Text style={s.heroSmall}>{monthExpenses.length} movimientos</Text><Pressable style={s.heroButton} onPress={()=>open('expense')}><Text style={s.heroButtonText}>+ Gasto</Text></Pressable></View></View>
        {section('Historial')}<View style={s.panel}>{data.expenses.map(expenseRow)}{!data.expenses.length && empty('Aún no has registrado gastos.')}</View>
      </>}
      {tab === 'Workflows' && <>
        <Text style={s.subheading}>Diseña tus automatizaciones. Los borradores se guardan en este dispositivo y todavía no se ejecutan.</Text>
        <Pressable onPress={()=>open('workflow')} style={s.primary}><Text style={s.primaryText}>+ Nuevo workflow</Text></Pressable>
        {section('Mis workflows')}
        <View style={s.panel}>{data.workflows.map(w=><View key={w.id} style={s.workflow}><View style={s.workflowTop}><Text style={s.itemTitle}>{w.title}</Text><Pressable accessibilityLabel={'Eliminar '+w.title} onPress={()=>remove('workflows',w.id)}><Text style={s.remove}>×</Text></Pressable></View>{w.description ? <Text style={s.subheading}>{w.description}</Text> : null}<Text style={s.draft}>BORRADOR · NO EJECUTADO</Text></View>)}{!data.workflows.length && empty('Crea tu primer workflow para diseñar una automatización.')}</View>
      </>}
    </ScrollView>
    <View style={s.nav}>{(Object.keys(symbols) as Tab[]).map(t=><Pressable key={t} accessibilityRole="tab" accessibilityState={{selected:tab===t}} onPress={()=>setTab(t)} style={s.navItem}><View style={[s.navIcon,tab===t && s.navActive]}><Text style={[s.navSymbol,tab===t && s.navSymbolActive]}>{symbols[t]}</Text></View><Text style={[s.navLabel,tab===t&&s.navLabelActive]}>{t}</Text></Pressable>)}</View>
    <Modal visible={editor!==null} transparent animationType="slide" onRequestClose={()=>setEditor(null)}>
      <KeyboardAvoidingView behavior={Platform.OS==='ios'?'padding':undefined} style={s.overlay}>
        <View style={s.sheet}><View style={s.sheetHeader}><Text style={s.sheetTitle}>{editor==='task'?'Nueva tarea':editor==='expense'?'Nuevo gasto':'Nuevo workflow'}</Text><Pressable onPress={()=>setEditor(null)} accessibilityLabel="Cerrar"><Text style={s.remove}>×</Text></Pressable></View>
          <Text style={s.fieldLabel}>Nombre</Text><TextInput style={s.input} value={title} onChangeText={setTitle} placeholder={editor==='expense'?'Ej. Comida':'Ej. Revisar proyectos'} placeholderTextColor={colors.muted} maxLength={100} />
          {editor!=='task' && <><Text style={s.fieldLabel}>{editor==='expense'?'Importe (€)':'Descripción (opcional)'}</Text><TextInput style={[s.input,editor==='workflow'&&s.multiline]} value={detail} onChangeText={setDetail} keyboardType={editor==='expense'?'decimal-pad':'default'} multiline={editor==='workflow'} placeholder={editor==='expense'?'0,00':'Qué debería hacer el workflow'} placeholderTextColor={colors.muted} maxLength={editor==='expense'?12:500}/></>}
          {error ? <Text style={s.warning}>{error}</Text>:null}
          <Pressable onPress={submit} disabled={!ready||!!storageError} style={[s.primary,(!ready||!!storageError)&&{opacity:0.5}]}><Text style={s.primaryText}>Guardar</Text></Pressable>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  </SafeAreaView>;
}

export default function App() { return <SafeAreaProvider><Hub/></SafeAreaProvider>; }

const s=StyleSheet.create({
 safe:{flex:1,backgroundColor:colors.bg},header:{paddingHorizontal:22,paddingTop:10,paddingBottom:12,flexDirection:'row',alignItems:'center',justifyContent:'space-between'},brandRow:{flexDirection:'row',alignItems:'center',gap:9},logo:{width:34,height:34,borderRadius:11,backgroundColor:colors.green,alignItems:'center',justifyContent:'center'},logoText:{color:colors.lime,fontWeight:'900',fontSize:24,lineHeight:29},brand:{fontSize:19,letterSpacing:-0.8,fontWeight:'800',color:colors.ink},local:{flexDirection:'row',alignItems:'center',gap:5,backgroundColor:'#E6EBE2',paddingHorizontal:10,paddingVertical:7,borderRadius:20},dot:{width:7,height:7,borderRadius:4,backgroundColor:'#69836C'},localText:{fontSize:12,color:colors.muted,fontWeight:'600'},
 content:{paddingHorizontal:22,paddingBottom:24, gap:12},date:{color:colors.muted,fontSize:13,textTransform:'capitalize',marginTop:8},heading:{fontSize:35,letterSpacing:-1.7,fontWeight:'800',color:colors.ink,marginTop:-6,marginBottom:5},subheading:{fontSize:14,color:colors.muted,lineHeight:21},hero:{backgroundColor:colors.green,borderRadius:24,padding:22,gap:12},heroLabel:{fontSize:14,color:'#D5E6DA',fontWeight:'600'},heroValue:{fontSize:43,fontWeight:'800',letterSpacing:-2,color:colors.white},heroBottom:{flexDirection:'row',alignItems:'center',justifyContent:'space-between'},heroSmall:{color:'#D5E6DA',fontSize:13},heroButton:{backgroundColor:colors.lime,paddingVertical:11,paddingHorizontal:17,borderRadius:16},heroButtonText:{color:colors.ink,fontWeight:'800',fontSize:14},metrics:{flexDirection:'row',gap:11},metric:{flex:1,backgroundColor:colors.white,borderRadius:20,padding:16,gap:8,minHeight:140},metricLabel:{color:colors.muted,fontWeight:'600',fontSize:13},metricNum:{color:colors.ink,fontWeight:'800',fontSize:33,letterSpacing:-1},track:{height:5,borderRadius:8,backgroundColor:'#E7EDE5',overflow:'hidden'},fill:{height:5,backgroundColor:colors.green},caption:{fontSize:12,color:colors.muted},sectionHead:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',marginTop:9},sectionTitle:{fontSize:20,fontWeight:'800',color:colors.ink,letterSpacing:-0.6},link:{color:colors.green,fontSize:13,fontWeight:'700'},panel:{backgroundColor:colors.white,borderRadius:19,paddingHorizontal:15,paddingVertical:5},item:{flexDirection:'row',alignItems:'center',gap:10,minHeight:64,paddingVertical:12,borderBottomWidth:StyleSheet.hairlineWidth,borderColor:colors.line},taskAction:{flexDirection:'row',alignItems:'center',gap:12,flex:1},check:{height:25,width:25,borderRadius:9,borderColor:'#9FB3A7',borderWidth:1.5,justifyContent:'center',alignItems:'center'},checked:{backgroundColor:colors.green,borderColor:colors.green},checkText:{color:'white',fontWeight:'800'},itemTitle:{fontSize:15,color:colors.ink,fontWeight:'600',flexShrink:1},done:{textDecorationLine:'line-through',color:colors.muted},remove:{fontSize:25,color:colors.muted,paddingHorizontal:5},expenseIcon:{width:37,height:37,borderRadius:12,backgroundColor:'#E7F0E7',alignItems:'center',justifyContent:'center'},expenseSymbol:{color:colors.green,fontWeight:'800',fontSize:18},flex:{flex:1,gap:3},amount:{fontWeight:'800',fontSize:14,color:colors.ink},empty:{color:colors.muted,fontSize:14,paddingVertical:18,lineHeight:21},addInline:{paddingVertical:14},primary:{backgroundColor:colors.green,borderRadius:15,padding:16,alignItems:'center'},primaryText:{color:'white',fontWeight:'800',fontSize:15},workflow:{paddingVertical:15,gap:7,borderBottomWidth:StyleSheet.hairlineWidth,borderColor:colors.line},workflowTop:{flexDirection:'row',alignItems:'center',justifyContent:'space-between'},draft:{fontSize:10,letterSpacing:0.5,color:colors.muted,fontWeight:'700'},nav:{flexDirection:'row',paddingHorizontal:8,paddingTop:8,paddingBottom:5,backgroundColor:colors.white,borderTopWidth:1,borderColor:colors.line},navItem:{flex:1,alignItems:'center',gap:3},navIcon:{width:44,height:32,borderRadius:12,alignItems:'center',justifyContent:'center'},navActive:{backgroundColor:'#E1F0DA'},navSymbol:{fontSize:24,color:colors.muted,fontWeight:'600',lineHeight:28},navSymbolActive:{color:colors.green},navLabel:{fontSize:11,color:colors.muted,fontWeight:'500'},navLabelActive:{color:colors.green,fontWeight:'800'},
 overlay:{flex:1,backgroundColor:'#132B23AA',justifyContent:'flex-end'},sheet:{backgroundColor:colors.bg,borderTopLeftRadius:28,borderTopRightRadius:28,padding:24,paddingBottom:38,gap:12},sheetHeader:{flexDirection:'row',justifyContent:'space-between',alignItems:'center'},sheetTitle:{fontSize:24,fontWeight:'800',color:colors.ink,letterSpacing:-0.6},fieldLabel:{fontSize:13,color:colors.ink,fontWeight:'700'},input:{padding:14,backgroundColor:'white',borderRadius:13,color:colors.ink,fontSize:16,borderWidth:1,borderColor:colors.line},multiline:{minHeight:86,textAlignVertical:'top'},warning:{color:'#B44230',padding:10,fontSize:13}
});
