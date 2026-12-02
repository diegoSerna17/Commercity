import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import StatsSection from "./StatsSection.jsx";

const TARJETAS = {
  total_ventas: 12,
  total_neto_vendedor: 2500000,
  unidades_vendidas: 30,
  total_comision: 250000,
};

describe("StatsSection", () => {
  it("muestra ceros cuando tarjetas e ingresos son nulos", () => {
    render(<StatsSection tarjetas={null} ingresos={null} />);

    expect(screen.getByText("Ventas Totales")).toBeInTheDocument();
    expect(screen.getByText("Dinero Recaudado (90%)")).toBeInTheDocument();
    expect(screen.getByText("Total vendido")).toBeInTheDocument();
    expect(screen.getAllByText("0")).toHaveLength(1);
    expect(screen.getAllByText("$0")).toHaveLength(2);
  });

  it("formatea ventas, dinero recaudado y total vendido", () => {
    render(
      <StatsSection
        tarjetas={TARJETAS}
        ingresos={{ resumen: { total_bruto: 300000 }, items: [] }}
      />
    );

    expect(screen.getByText("12")).toBeInTheDocument();
    expect(screen.getByText("$2.500.000")).toBeInTheDocument();
    expect(screen.getByText("$300.000")).toBeInTheDocument();
  });

  it("no muestra comision, unidades ni el neto duplicado", () => {
    render(
      <StatsSection
        tarjetas={TARJETAS}
        ingresos={{ resumen: { total_bruto: 300000 }, items: [] }}
      />
    );

    expect(screen.queryByText("Unidades vendidas")).not.toBeInTheDocument();
    expect(screen.queryByText("Comisión plataforma")).not.toBeInTheDocument();
    expect(screen.queryByText("Ingresos netos (90%)")).not.toBeInTheDocument();
    expect(
      screen.queryByText(/Transacciones registradas/)
    ).not.toBeInTheDocument();
    expect(screen.queryByText(/flujo 90\/10/)).not.toBeInTheDocument();
  });

  it("lista los ultimos ingresos con fecha y montos", () => {
    render(
      <StatsSection
        tarjetas={TARJETAS}
        ingresos={{
          items: [
            {
              id: 1,
              nombre_producto: "Teclado",
              fecha_pedido: "2026-10-12T10:00:00.000Z",
              referencia_pedido: "REF-1",
              estado_envio: "Entregado",
              monto_vendedor: 90000,
              valor_subtotal: 100000,
            },
          ],
        }}
      />
    );

    expect(screen.getByText("Últimos ingresos")).toBeInTheDocument();
    expect(screen.getByText("Teclado")).toBeInTheDocument();
    expect(screen.getByText(/REF-1 · Entregado/)).toBeInTheDocument();
    expect(screen.getByText("$90.000")).toBeInTheDocument();
    expect(screen.getByText("de $100.000")).toBeInTheDocument();
  });

  it("omite la fecha cuando el valor no es una fecha valida", () => {
    render(
      <StatsSection
        tarjetas={null}
        ingresos={{
          items: [
            {
              id: 2,
              nombre_producto: "Mouse",
              fecha_pedido: "no-es-fecha",
              referencia_pedido: "REF-2",
              estado_envio: "Pendiente",
              monto_vendedor: 10000,
              valor_subtotal: 20000,
            },
          ],
        }}
      />
    );

    expect(screen.getByText(/· REF-2 · Pendiente/)).toBeInTheDocument();
  });
});
