import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

// El asistente busca pictogramas en ARASAAC: en pruebas no hay red (el `fetch`
// de src/test/setup.ts falla siempre) y el tablero nace sin pictogramas.
// Antes se simulaba aquí un módulo que ya no existe y la prueba salía a la red.
import HubAulaView from './HubAulaView';
import { useStore, type Board } from '../store/boardStore';
import { vaciarMemoriaDeBusquedas } from '../utils/arasaac';

function tablero(id: string, meta: Board['meta']): Board {
    return { id, title: id, ownerId: 'docente', columns: [], tasks: [], createdAt: 1, meta };
}

function montar(boards: Board[], ruta = '/aula/hub') {
    useStore.setState({
        boards,
        activeBoardId: null,
        currentUser: { id: 'docente', username: 'Luis', role: 'teacher', mode: 'express' },
    });
    render(<MemoryRouter initialEntries={[ruta]}><HubAulaView /></MemoryRouter>);
}

describe('HubAulaView', () => {
    beforeEach(() => {
        vi.mocked(fetch).mockClear();
        vaciarMemoriaDeBusquedas();
        vi.spyOn(console, 'error').mockImplementation(() => {});
        useStore.setState({ hubByUser: {} });
    });

    it('pinta una tarjeta por área (adoptando las asignaturas de los tableros) y «Sin asignatura» para el resto', () => {
        montar([
            tablero('Dictado', { subject: 'Lengua', scheduledFor: '2026-10-06' }),
            tablero('Equilibrios', { subject: 'EF' }),
            tablero('Suelto', undefined),
        ]);
        expect(screen.getByRole('region', { name: 'Área EF' })).toHaveTextContent('Equilibrios');
        expect(screen.getByRole('region', { name: 'Área Lengua' })).toHaveTextContent('Dictado');
        expect(screen.getByRole('region', { name: 'Área Sin asignatura' })).toHaveTextContent('Suelto');
        expect(useStore.getState().getHubConfig().areas.map(a => a.name)).toEqual(['EF', 'Lengua']);
    });

    it('escribir un área y pulsar Enter crea la tarjeta vacía al instante', async () => {
        montar([tablero('Dictado', { subject: 'Lengua' })]);
        await userEvent.type(screen.getByLabelText('Nueva área'), 'Matemáticas{Enter}');
        const area = screen.getByRole('region', { name: 'Área Matemáticas' });
        expect(area).toHaveTextContent('Arrastra aquí un tablero');
        expect(screen.getByLabelText('Nueva área')).toHaveValue('');
        await userEvent.type(screen.getByLabelText('Nueva área'), 'matemáticas{Enter}');
        expect(screen.getByRole('alert')).toHaveTextContent('ya existe');
    });

    it('cambiar la fecha en la tarjeta actualiza la ficha del tablero', async () => {
        montar([tablero('Dictado', { subject: 'Lengua' })]);
        const fecha = screen.getByLabelText('Fecha prevista de Dictado');
        await userEvent.type(fecha, '2026-10-13');
        expect(useStore.getState().boards[0].meta?.scheduledFor).toBe('2026-10-13');
    });

    it('un tablero se quita del área o se añade desde el desplegable', async () => {
        montar([tablero('Dictado', { subject: 'Lengua' }), tablero('Suelto', undefined)]);
        await userEvent.click(screen.getByRole('button', { name: 'Acciones de Dictado' }));
        await userEvent.click(screen.getByText('Quitar del área'));
        expect(useStore.getState().boards[0].meta?.subject).toBeUndefined();

        await userEvent.selectOptions(screen.getByLabelText('Añadir tablero existente a Lengua'), 'Suelto');
        expect(useStore.getState().boards[1].meta?.subject).toBe('Lengua');
    });

    it('eliminar un área deja sus tableros sin asignatura, sin borrarlos', async () => {
        montar([tablero('Dictado', { subject: 'Lengua' })]);
        await userEvent.click(screen.getByRole('button', { name: 'Acciones del área Lengua' }));
        await userEvent.click(screen.getByText('Eliminar área'));
        await userEvent.click(screen.getByRole('button', { name: 'Eliminar área' }));
        expect(screen.queryByRole('region', { name: 'Área Lengua' })).not.toBeInTheDocument();
        expect(useStore.getState().boards).toHaveLength(1);
        expect(within(screen.getByRole('region', { name: 'Área Sin asignatura' })).getByText('Dictado')).toBeInTheDocument();
    });

    it('el horario asigna área y tablero a una franja y abre el tablero', async () => {
        montar([tablero('Dictado', { subject: 'Lengua' })], '/aula/hub?vista=horario');
        expect(screen.getByRole('table', { name: 'Horario semanal' })).toBeInTheDocument();
        await userEvent.click(screen.getByRole('button', { name: 'Asignar Lunes 09:00' }));
        const areaId = useStore.getState().getHubConfig().areas[0].id;
        await userEvent.selectOptions(screen.getByLabelText('Área'), areaId);
        await userEvent.selectOptions(screen.getByLabelText('Tablero que se abre'), 'Dictado');
        await userEvent.click(screen.getByRole('button', { name: 'Guardar' }));
        const celda = screen.getByTestId('hub-slot');
        expect(celda).toHaveTextContent('Lengua');
        await userEvent.click(within(celda).getByRole('button', { name: 'Abrir Dictado' }));
        expect(useStore.getState().activeBoardId).toBe('Dictado');
    });

    it('soltar un .md sobre un área abre el asistente y el tablero nace en esa área', async () => {
        montar([tablero('Dictado', { subject: 'Lengua' })]);
        const area = screen.getByRole('region', { name: 'Área Lengua' });
        const file = new File(['# Lun 19/10 · 09:00 · Sesión de prueba\n\n## Secuencia\n\n1. Leer\n2. Escribir\n'], 'sesion.md', { type: 'text/markdown' });
        const dataTransfer = { files: [file], items: [{ kind: 'file' }], types: ['Files'], dropEffect: 'copy' };
        fireEvent.dragEnter(area, { dataTransfer });
        expect(area).toHaveTextContent('Suelta el .md para crear el tablero en Lengua');
        fireEvent.drop(area, { dataTransfer });
        expect(await screen.findByText('Archivo cargado: sesion.md')).toBeInTheDocument();
        await userEvent.click(screen.getByRole('button', { name: /Crear sesión|Generar Tablero/ }));
        await waitFor(() => expect(useStore.getState().boards).toHaveLength(2));
        const nuevo = useStore.getState().boards.find(b => b.id !== 'Dictado');
        expect(nuevo?.meta?.subject).toBe('Lengua');
        expect(nuevo?.tasks.length).toBeGreaterThan(0);
        // Sin red: una sola consulta fallida y ningún paso se queda esperando.
        expect(vi.mocked(fetch)).toHaveBeenCalledTimes(1);
        expect(nuevo?.tasks.every(t => !t.pictograms?.length)).toBe(true);
    });

    it('el horario se prepara por semanas: asignar «solo ese día» pone la fecha al tablero y no afecta a la semana siguiente', async () => {
        montar([tablero('Dictado', { subject: 'Lengua' })], '/aula/hub?vista=horario');
        const etiqueta = screen.getByTestId('hub-week-label').textContent;
        await userEvent.click(screen.getByRole('button', { name: 'Asignar Lunes 09:00' }));
        const areaId = useStore.getState().getHubConfig().areas[0].id;
        await userEvent.selectOptions(screen.getByLabelText('Área'), areaId);
        await userEvent.selectOptions(screen.getByLabelText('Tablero que se abre'), 'Dictado');
        expect(screen.getByRole('radio', { name: /Solo el lunes/ })).toBeChecked();
        await userEvent.click(screen.getByRole('button', { name: 'Guardar' }));

        const meta = useStore.getState().boards[0].meta;
        expect(meta?.scheduledFor).toMatch(/^\d{4}-\d{2}-\d{2}$/);
        expect(meta?.scheduledTime).toBe('09:00');
        expect(within(screen.getByTestId('hub-slot')).getByRole('button', { name: 'Abrir Dictado' })).toBeInTheDocument();
        // La celda no guarda el tablero: solo el área.
        expect(useStore.getState().getHubConfig().slots[`${useStore.getState().getHubConfig().periods[0].id}:1`]).toEqual({ areaId });

        await userEvent.click(screen.getByRole('button', { name: 'Semana siguiente' }));
        expect(screen.getByTestId('hub-week-label').textContent).not.toBe(etiqueta);
        const celda = screen.getByTestId('hub-slot');
        expect(celda).toHaveTextContent('Lengua');
        expect(celda).toHaveTextContent('Sin tablero');
        await userEvent.click(screen.getByRole('button', { name: 'Esta semana' }));
        expect(screen.getByTestId('hub-week-label').textContent).toBe(etiqueta);
    });

    it('sin áreas ni tableros muestra el vacío', () => {
        montar([]);
        expect(screen.getByText(/Aún no hay áreas ni tableros/)).toBeInTheDocument();
    });
});
