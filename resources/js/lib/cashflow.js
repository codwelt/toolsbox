import { columnName } from './xlsx';

/** Meses seguidos desde «2027-01»: [{ key, label }]. */
export function monthList(start, count) {
    const [year, month] = start.split('-').map(Number);
    return Array.from({ length: count }, (_, index) => {
        const date = new Date(Date.UTC(year, month - 1 + index, 1));
        const name = new Intl.DateTimeFormat('es', { month: 'short', timeZone: 'UTC' }).format(date).replace('.', '');
        return { key: date.toISOString().slice(0, 7), label: `${name} ${String(date.getUTCFullYear()).slice(2)}` };
    });
}

/**
 * Valor de un concepto en cada mes. kind: month (todos los meses desde «from») u once (solo en «from»).
 * growth: cambio mensual en porcentaje. delay: meses que tarda en llegar el dinero de una venta.
 */
export const spread = ({ value, kind, from, growth }, count, delay = 0) => Array.from({ length: count }, (_, index) => {
    const turn = index - delay - ((from || 1) - 1);
    if (turn < 0 || (kind === 'once' && turn)) return 0;
    return Math.round((value || 0) * (1 + (growth || 0) / 100) ** turn * 100) / 100;
});

export function cashFlow({ start, count, opening, income, expenses, delay }) {
    const months = monthList(start, count);
    const build = (rows, wait) => rows.filter((row) => row.value).map((row) => ({ id: row.id, name: row.name || 'Sin nombre', values: spread(row, count, wait) }));
    const [ins, outs] = [build(income, delay || 0), build(expenses, 0)];
    const sum = (rows, index) => rows.reduce((total, row) => total + row.values[index], 0);
    let balance = opening || 0;
    const totals = months.map((month, index) => {
        const [received, paid] = [sum(ins, index), sum(outs, index)];
        const before = balance;
        balance = before + received - paid;
        return { ...month, before, received, paid, net: received - paid, balance };
    });
    const lowest = totals.reduce((min, item) => (item.balance < min.balance ? item : min), totals[0]);
    return { months, income: ins, expenses: outs, totals, lowest, final: balance, firstNegative: totals.find((item) => item.balance < 0) || null, missing: Math.max(0, -lowest.balance) };
}

/** Hoja con fórmulas: al cambiar un valor en Excel se actualizan los totales y el saldo. */
export function cashFlowSheet({ months, income, expenses, totals }) {
    const columns = months.map((_, index) => columnName(index + 1));
    const last = columns.at(-1);
    const rows = [[{ v: 'Concepto', s: 'head' }, ...months.map((month) => ({ v: month.label, s: 'head' })), { v: 'Total', s: 'head' }]];
    const money = (v, f = '', s = 'money') => ({ v, f, s });
    const add = (label, cells, total) => rows.push([label, ...cells, ...(total === null ? [] : [total])]);
    const line = (label, values) => add(label, values.map((value) => money(value)), money(values.reduce((a, b) => a + b, 0), `SUM(B${rows.length + 1}:${last}${rows.length + 1})`));
    const group = (title, items, name, key) => {
        rows.push([{ v: title, s: 'bold' }]);
        const first = rows.length + 1;
        (items.length ? items : [{ name: '', values: months.map(() => 0) }]).forEach((item) => line(item.name, item.values));
        const end = rows.length;
        add({ v: name, s: 'bold' }, columns.map((column, index) => money(totals[index][key], `SUM(${column}${first}:${column}${end})`, 'total')), money(totals.reduce((sum, item) => sum + item[key], 0), `SUM(B${end + 1}:${last}${end + 1})`, 'total'));
        return end + 1;
    };
    const opening = rows.length + 1;
    rows.push([]); // se completa al conocer la fila del saldo final
    const received = group('Entradas de dinero', income, 'Total entradas', 'received');
    const paid = group('Salidas de dinero', expenses, 'Total salidas', 'paid');
    const closing = rows.length + 1;
    add({ v: 'Saldo al final del mes', s: 'bold' }, columns.map((column, index) => money(totals[index].balance, `${column}${opening}+${column}${received}-${column}${paid}`, 'total')), null);
    rows[opening - 1] = [{ v: 'Saldo al empezar el mes', s: 'bold' }, ...columns.map((_, index) => money(totals[index].before, index ? `${columns[index - 1]}${closing}` : ''))];
    return { name: 'Flujo de caja', widths: [32, ...months.map(() => 14), 16], rows };
}
