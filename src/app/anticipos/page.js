import { auth } from "@/auth";
import { redirect } from "next/navigation";
import { getUserByEmail } from "@/app/lib/backend";
import { Eye, RefreshCw, Banknote, ChevronLeft, ChevronRight, FileText } from "lucide-react";
import AnticipoFacturarButton from "./AnticipoFacturarButton";
import styles from "./anticipos.module.css";

function puedeVerTodosAnticipos(user) {
  const r = (user?.RolNombre || "").trim().toUpperCase();

  return (
    r === "ADMINISTRADOR" ||
    r === "COMPRAS" ||
    r === "CONTABILIDAD"
  );
}
async function fetchAnticipos({ userId, scope, filtros }) {
  const base = process.env.NEXT_PUBLIC_BACKEND_URL;
  const url = new URL(`${base}/api/anticipos`);
  url.searchParams.set("userId", userId);
  url.searchParams.set("scope", scope);

  Object.entries(filtros || {}).forEach(([k, v]) => {
    if (v) url.searchParams.set(k, v);
  });

  const res = await fetch(url, { cache: "no-store" });
  if (!res.ok) throw new Error(await res.text());
  return res.json();
}

function fmtDate(s) {
  if (!s) return "—";
  const d = new Date(s);
  if (Number.isNaN(d.getTime())) return s;
  return d.toISOString().slice(0, 10);
}

function badge(estadoRaw) {
  const estado = (estadoRaw || "PENDIENTE").toUpperCase();

  const cls =
    estado === "PAGADO"
      ? styles.badgePagado
      : estado === "APROBADA" || estado === "APROBADO"
      ? styles.badgeAprobada
      : estado === "ANULADA" ||
        estado === "ANULADO" ||
        estado === "RECHAZADA" ||
        estado === "RECHAZADO"
      ? styles.badgeRechazada
      : styles.badgePendiente;

  return <span className={`${styles.badge} ${cls}`}>{estado}</span>;
}

function fmtFechaHora(v) {
  if (!v) return null;
  const d = new Date(v);
  if (Number.isNaN(d.getTime())) return v;
  return d.toLocaleString("es-EC", { dateStyle: "short", timeStyle: "short" });
}

function ActionButton({ href, title, children, variant = "blue" }) {
  return (
    <a
      href={href}
      title={title}
      className={`${styles.actionBtn} ${styles[`action${variant}`]}`}
    >
      {children}
    </a>
  );
}

export default async function AnticiposPage({ searchParams }) {
  const session = await auth();
  if (!session) redirect("/");

  const user = await getUserByEmail(session.user.email);
  if (!user) redirect("/");

  const puedeVerTodos = puedeVerTodosAnticipos(user);
  const scope = puedeVerTodos ? "all" : "mine";

  const rolActual = (user?.RolNombre || "").trim().toUpperCase();
  const puedeAdministrativo = rolActual === "COMPRAS" || rolActual === "ADMINISTRADOR";
  const puedeContabilidad = rolActual === "CONTABILIDAD" || rolActual === "ADMINISTRADOR";

  const q = (searchParams?.q || "").toString().trim();
  const estadoAdministrativoF = (searchParams?.estadoAdministrativo || "").toString().trim();
  const estadoContabilidadF = (searchParams?.estadoContabilidad || "").toString().trim();
  const fechaDesde = (searchParams?.fechaDesde || "").toString().trim();
  const fechaHasta = (searchParams?.fechaHasta || "").toString().trim();

  const filtros = {
    q,
    estadoAdministrativo: estadoAdministrativoF,
    estadoContabilidad: estadoContabilidadF,
    fechaDesde,
    fechaHasta,
  };

  const hayFiltros = Object.values(filtros).some(Boolean);

  const data = await fetchAnticipos({
    userId: user.IdUsuario,
    scope,
    filtros,
  });

  const items = data.items || [];

  const currentPage = Number(searchParams?.page || 1);
  const pageSize = 8;
  const totalPages = Math.max(1, Math.ceil(items.length / pageSize));

  const safePage = Math.min(Math.max(currentPage, 1), totalPages);
  const start = (safePage - 1) * pageSize;
  const paginatedItems = items.slice(start, start + pageSize);

  const paramsBase = {
    userId: String(user.IdUsuario),
    scope,
    ...Object.fromEntries(Object.entries(filtros).filter(([, v]) => v)),
  };

  const excelHref = `${process.env.NEXT_PUBLIC_BACKEND_URL}/api/anticipos/export-excel?${new URLSearchParams(
    paramsBase
  ).toString()}`;

  const buildPageLink = (page) => {
    const qs = new URLSearchParams(
      Object.fromEntries(Object.entries(filtros).filter(([, v]) => v))
    );
    if (page > 1) qs.set("page", String(page));
    const s = qs.toString();
    return `/anticipos${s ? `?${s}` : ""}`;
  };

  return (
    <div className={styles.wrap}>
      <div className={styles.header}>
        <div>
          <h1 className={styles.title}>
            {puedeVerTodos ? "Anticipos" : "Mis anticipos"}
          </h1>
          <p className={styles.subtitle}>
            Gestión y seguimiento de solicitudes de anticipo.
          </p>
        </div>

        <div className={styles.filters}>
          <a className={`${styles.chip} ${styles.active}`} href="/anticipos">
            Todos
          </a>
          <a className={styles.chip} href={excelHref}>
            Descargar Excel
          </a>
          <a className={styles.primaryChip} href="/anticipos/new">
            Nueva solicitud de anticipo
          </a>
        </div>
      </div>

      <form className={styles.filterBar} action="/anticipos" method="get">
        <input
          type="text"
          name="q"
          placeholder="Buscar por código, beneficiario, motivo, CI/RUC o solicitante"
          defaultValue={q}
        />

        <select name="estadoAdministrativo" defaultValue={estadoAdministrativoF}>
          <option value="">Estado Administrativo: Todos</option>
          <option value="PENDIENTE">Pendiente</option>
          <option value="APROBADO">Aprobado</option>
          <option value="RECHAZADO">Rechazado</option>
          <option value="ANULADO">Anulado</option>
        </select>

        <select name="estadoContabilidad" defaultValue={estadoContabilidadF}>
          <option value="">Estado Contabilidad: Todos</option>
          <option value="PENDIENTE">Pendiente</option>
          <option value="PAGADO">Pagado</option>
          <option value="RECHAZADO">Rechazado</option>
        </select>

        <input type="date" name="fechaDesde" defaultValue={fechaDesde} title="Fecha desde" />
        <input type="date" name="fechaHasta" defaultValue={fechaHasta} title="Fecha hasta" />

        <button type="submit">Filtrar</button>

        {hayFiltros && (
          <a className={styles.clearLink} href="/anticipos">
            Limpiar filtros
          </a>
        )}
      </form>

      <div className={styles.card}>
        {items.length === 0 ? (
          <div className={styles.empty}>
            No hay solicitudes de anticipo registradas.
          </div>
        ) : (
          <>
            <div className={styles.tableWrap}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>Código</th>
                    {puedeVerTodos && <th>Solicitante</th>}
                    <th>Fecha</th>
                    <th>Monto</th>
                    <th>Beneficiario</th>
                    <th>Motivo</th>
                    <th>Fecha máx. de pago</th>
                    <th>Fecha de Pago</th>
                    <th>Estado Administrativo</th>
                    <th>Estado Contabilidad</th>
                    <th className={styles.center}>Acciones</th>
                  </tr>
                </thead>

                <tbody>
                  {paginatedItems.map((a) => {
                    const estadoAdministrativo = (a.EstadoAdministrativo || "PENDIENTE").toUpperCase();
                    const estadoContabilidad = (a.EstadoContabilidad || "PENDIENTE").toUpperCase();
                    const cerradoEnAdministrativo =
                      estadoAdministrativo === "ANULADO" || estadoAdministrativo === "RECHAZADO";
                    // Una aprobacion/rechazo por el link de correo llega al buzon
                    // compartido de Compras, no a una persona puntual: si no quedo
                    // un usuario especifico (cambio manual), se atribuye al equipo.
                    const usuarioAdministrativo =
                      a.UsuarioEstadoAdministrativo ||
                      (estadoAdministrativo !== "PENDIENTE" ? "EQUIPO ADMINISTRATIVO" : null);

                    return (
                      <tr key={a.IdAnticipo}>
                        <td>
                          <span className={styles.code}>
                            {a.Codigo || `ANT-${a.IdAnticipo}`}
                          </span>
                        </td>

                        {puedeVerTodos && (
                          <td>
                            <div className={styles.userName}>
                              {a.SolicitanteNombre || "—"}
                            </div>
                            <div className={styles.userEmail}>
                              {a.SolicitanteCorreo || ""}
                            </div>
                          </td>
                        )}

                        <td>{fmtDate(a.Fecha)}</td>

                        <td>
                          <span className={styles.amount}>
                            {a.Monto} {a.Moneda}
                          </span>
                        </td>

                        <td>{a.BeneficiarioCheque || "—"}</td>

                        <td className={styles.reason}>
                          {a.Motivo1 || "—"}
                        </td>

                        <td>{fmtDate(a.FechaMaximaLiquidacion)}</td>

                        <td>
                          {estadoContabilidad === "PAGADO"
                            ? fmtDate(a.FechaEstadoContabilidad)
                            : "—"}
                        </td>

                        <td>
                          {badge(a.EstadoAdministrativo)}
                          {a.FechaEstadoAdministrativo && (
                            <div className={styles.stateSub}>
                              {fmtFechaHora(a.FechaEstadoAdministrativo)}
                              {usuarioAdministrativo ? ` — ${usuarioAdministrativo}` : ""}
                            </div>
                          )}
                        </td>

                        <td>
                          {badge(a.EstadoContabilidad)}
                          {a.FechaEstadoContabilidad && (
                            <div className={styles.stateSub}>
                              {fmtFechaHora(a.FechaEstadoContabilidad)}
                              {a.UsuarioEstadoContabilidad
                                ? ` — ${a.UsuarioEstadoContabilidad}`
                                : ""}
                            </div>
                          )}
                        </td>

                        <td>
                          <div className={styles.actions}>
                            <ActionButton
                              href={`/anticipos/${a.IdAnticipo}`}
                              title="Ver detalle"
                              variant="blue"
                            >
                              <Eye size={17} />
                            </ActionButton>

                            {a.AdjuntoPdfUrl && (
                              <ActionButton
                                href={a.AdjuntoPdfUrl}
                                title="Ver / descargar PDF"
                                variant="green"
                              >
                                <FileText size={17} />
                              </ActionButton>
                            )}

                            {puedeAdministrativo && !cerradoEnAdministrativo && (
                              <ActionButton
                                href={`/anticipos/${a.IdAnticipo}/estado?depto=administrativo`}
                                title="Cambiar estado administrativo"
                                variant="purple"
                              >
                                <RefreshCw size={17} />
                              </ActionButton>
                            )}

                            {puedeContabilidad &&
                              estadoAdministrativo === "APROBADO" &&
                              estadoContabilidad !== "PAGADO" && (
                              <ActionButton
                                href={`/anticipos/${a.IdAnticipo}/estado?depto=contabilidad`}
                                title="Cambiar estado contabilidad"
                                variant="orange"
                              >
                                <Banknote size={17} />
                              </ActionButton>
                            )}

                            {puedeVerTodos && estadoContabilidad === "PAGADO" && (
                            <AnticipoFacturarButton
                                idAnticipo={a.IdAnticipo}
                                idOC={a.IdOC}
                                userId={user.IdUsuario}
                            />
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className={styles.pagination}>
              <div className={styles.pageInfo}>
                Mostrando {start + 1} - {Math.min(start + pageSize, items.length)} de{" "}
                {items.length}
              </div>

              <div className={styles.pageControls}>
                <a
                  className={`${styles.pageBtn} ${
                    safePage === 1 ? styles.disabled : ""
                  }`}
                  href={safePage === 1 ? "#" : buildPageLink(safePage - 1)}
                >
                  <ChevronLeft size={16} />
                  Anterior
                </a>

                <span className={styles.pageNumber}>
                  Página {safePage} de {totalPages}
                </span>

                <a
                  className={`${styles.pageBtn} ${
                    safePage === totalPages ? styles.disabled : ""
                  }`}
                  href={
                    safePage === totalPages ? "#" : buildPageLink(safePage + 1)
                  }
                >
                  Siguiente
                  <ChevronRight size={16} />
                </a>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}