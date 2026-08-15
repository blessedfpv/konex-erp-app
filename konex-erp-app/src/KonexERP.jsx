import React, { useState, useMemo, useEffect } from "react";
import {
  LayoutDashboard, Receipt, Boxes, Users, Calculator, Plus, Search, Printer,
  AlertTriangle, TrendingUp, Package, FileText, X, Check, Menu, Wallet,
  Trash2, ArrowUpRight, ArrowDownRight, Save, Building2, Globe, Download,
  Eye, Layers, Send, Store, RefreshCw, Link2, Upload, CircleDashed, ShoppingCart,
  GraduationCap, Percent, ShieldCheck, Info, Undo2, Settings,
} from "lucide-react";

/* ==================================================================
   IDENTIDAD DE MARCA
   El isotipo es la "O" de KONEX: anillo abierto con la pala entrando
   hacia el centro. Se dibuja en SVG para que escale y se recoloree.
   ================================================================== */

const TEAL = "#0E7C93"; // color del logotipo original, para fondos claros

const RingGlyph = ({ className = "", style }) => (
  <svg viewBox="0 0 100 100" className={className} style={style} aria-hidden="true">
    <circle
      cx="50" cy="50" r="33" fill="none" stroke="currentColor" strokeWidth="19"
      strokeDasharray="176 32" transform="rotate(-58 50 50)"
    />
    <line
      x1="75" y1="25" x2="57" y2="43" stroke="currentColor"
      strokeWidth="19" strokeLinecap="round"
    />
  </svg>
);

const KonexLogo = ({ variant = "dark", size = "md" }) => {
  const s = {
    sm: { word: "text-base", ring: "h-3 w-3", sub: "text-xs", gap: "gap-1" },
    md: { word: "text-xl", ring: "h-4 w-4", sub: "text-xs", gap: "gap-1" },
    lg: { word: "text-3xl", ring: "h-6 w-6", sub: "text-sm", gap: "gap-1.5" },
  }[size];
  const color = variant === "paper" ? { color: TEAL } : {};
  return (
    <div className={variant === "paper" ? "" : "text-cyan-400"} style={color}>
      <div className={`flex items-center ${s.gap} font-black leading-none tracking-tight ${s.word}`}>
        <span>K</span>
        <RingGlyph className={s.ring} />
        <span>NEX</span>
      </div>
      <div
        className={`mt-1 font-semibold uppercase ${s.sub}`}
        style={{ letterSpacing: "0.42em", opacity: 0.85 }}
      >
        Drone
      </div>
    </div>
  );
};

/* ==================================================================
   ENTORNO Y PERSISTENCIA

   · API_URL — la clave de Anthropic nunca viaja al navegador. El
     navegador llama a /api/anthropic (función serverless) y es el
     servidor quien añade la cabecera x-api-key.

   · usePersistido — el ERP guarda su estado en localStorage. Sin esto,
     un F5 borra las facturas emitidas, que en un programa de
     facturación es inaceptable. Es un apaño hasta que haya base de
     datos, pero cumple mientras el uso sea de un solo equipo.
   ================================================================== */

const API_URL = "/api/anthropic";

const leerGuardado = (clave, inicial) => {
  const base = typeof inicial === "function" ? inicial() : inicial;
  try {
    const v = window.localStorage.getItem("konex:" + clave);
    return v ? JSON.parse(v) : base;
  } catch (e) {
    return base;
  }
};

function usePersistido(clave, inicial) {
  const [valor, setValor] = useState(() => leerGuardado(clave, inicial));
  useEffect(() => {
    try {
      window.localStorage.setItem("konex:" + clave, JSON.stringify(valor));
    } catch (e) {
      /* modo privado o cuota llena: seguimos en memoria */
    }
  }, [clave, valor]);
  return [valor, setValor];
}

/* ==================================================================
   DATOS
   · Catálogo y pedidos: instantánea real de konexdrone.com (15 ago 2026)
   · Clientes B2B y facturas de compra: datos de demostración, marcados
   ================================================================== */

const SHOP = {
  name: "KoneX Drone",
  domain: "konexdrone.com",
  plan: "Basic",
  currency: "EUR",
  timezone: "CEST",
  country: "España",
  email: "konex.fpv@gmail.com",
  snapshot: "2026-08-15T08:44:00Z",
  mcp: "https://setup.shopify.com/mcp",
};

// Datos fiscales del emisor.
// El NIF 47750377P es un NIF de persona física: quien factura es el empresario
// individual, y "KoneX Drone" es el nombre comercial. Por eso la factura lleva
// el nombre y apellidos como razón fiscal, con la marca en el logotipo.
//
// Este mismo NIF sostiene DOS actividades en el alta censal, y de ahí sale
// toda la lógica de retenciones:
//   · empresarial (venta de componentes) → sección 1ª del IAE → sin retención
//   · profesional  (formación y talleres) → sección 2ª del IAE → retención IRPF
// Editable desde Contabilidad → Datos de facturación.
const EMISOR_INICIAL = {
  comercial: "KoneX Drone",
  nombre: "Albert Rosinés Cueto",
  nif: "ES47750377P",
  dir: "Av. Sant Jordi, 29",
  cp: "08770 Sant Sadurní d'Anoia",
  provincia: "Barcelona · España",
  email: "konex.fpv@gmail.com",
  telefono: "+34 645 437 752",
  web: "konexdrone.com",
  iban: "ES41 0081 0072 5800 0155 4466",
  bic: "BSABESBBXXX",
  banco: "Banc Sabadell",
  irpfTipo: 15, // 15% general · 7% durante el alta y los dos ejercicios siguientes
  vencimiento: 30, // días para el vencimiento por defecto
};

const IVA = 21;

// Estados miembros de la UE, para decidir el régimen de IVA de cada operación.
const UE = new Set([
  "ES", "DE", "FR", "IT", "PT", "NL", "BE", "AT", "IE", "LU", "FI", "SE", "DK",
  "PL", "CZ", "SK", "HU", "RO", "BG", "GR", "HR", "SI", "EE", "LV", "LT", "MT", "CY",
]);

// Series de numeración, calcadas de las que ya usas. Hacienda permite series
// separadas siempre que cada una sea correlativa y sin huecos, y cambiarte el
// formato a mitad de ejercicio solo generaría ruido con la gestoría: por eso el
// programa respeta T-005, S-001, B-2026-001 y FR-001-2026 tal cual.
const p3 = (n) => String(n).padStart(3, "0");

const SERIES = {
  talleres: {
    prefijo: "T", etiqueta: "Talleres de drones", tipo: "servicios",
    formato: (n) => `T-${p3(n)}`, patron: /^T-(\d+)$/,
  },
  streaming: {
    prefijo: "S", etiqueta: "Streaming y operador de dron", tipo: "servicios",
    formato: (n) => `S-${p3(n)}`, patron: /^S-(\d+)$/,
  },
  bienes: {
    prefijo: "B", etiqueta: "Mercancía B2B", tipo: "bienes",
    formato: (n, y) => `B-${y}-${p3(n)}`, patron: /^B-\d{4}-(\d+)$/,
  },
  rectificativa: {
    prefijo: "FR", etiqueta: "Rectificativas", tipo: null,
    formato: (n, y) => `FR-${p3(n)}-${y}`, patron: /^FR-(\d+)-\d{4}$/,
  },
};

/* Territorio de aplicación del IVA.
   Canarias, Ceuta y Melilla están fuera: allí se aplica IGIC o IPSI, no IVA.
   Se detecta por el código postal, no por el país, porque siguen siendo España.
   El IRPF en cambio sí se retiene con normalidad. */
const CP_FUERA_IVA = { 35: "Canarias", 38: "Canarias", 51: "Ceuta", 52: "Melilla" };

const territorioDe = (client) => {
  if (!client || ((client.country || "ES").toUpperCase() !== "ES")) return null;
  const cp = String(client.cp || "").replace(/\D/g, "").slice(0, 2);
  return CP_FUERA_IVA[Number(cp)] || null;
};

// mkProduct: los precios de Shopify son PVP con IVA incluido (B2C España).
// El coste unitario no viaja en la API de catálogo, así que se estima:
// marca propia ~45% del neto, reventa ~72%. Editable y marcado como estimado.
const mkProduct = (sku, name, cat, brand, stock, min, pvp) => {
  const neto = pvp / (1 + IVA / 100);
  const ratio = brand === "KoneX" ? 0.45 : 0.72;
  return {
    id: sku, sku, name, cat, brand, stock, min, pvp,
    neto: +neto.toFixed(2),
    b2b: +(neto * 0.8).toFixed(2),
    cost: +(neto * ratio).toFixed(2),
    est: true,
  };
};

const PRODUCTS_SEED = [
  mkProduct("FRM-KX-STR-V3", "KoneX Racing Frame Stretch V3", "Frames", "KoneX", 16, 10, 59.9),
  mkProduct("MTR-KX-2207-2100", "Motor KoneX 2207 2100KV 6S Unibell", "Motores", "KoneX", 116, 60, 23.9),
  mkProduct("KONEX-LIPO-6S-1500-150C", "LiPo KoneX 6S 1500mAh 150C", "Baterías", "KoneX", 139, 40, 35.49),
  mkProduct("BAT-KX-6S-1600", "LiPo KoneX 6S 1600mAh 150C XT60", "Baterías", "KoneX", 26, 40, 39.9),
  mkProduct("ANT-KX-24-55", "Antena KoneX 2.4GHz ELRS 55mm", "Antenas", "KoneX", 193, 60, 3.85),
  mkProduct("ANT-KX-24-75", "Antena KoneX 2.4GHz ELRS 75mm", "Antenas", "KoneX", 98, 60, 3.85),
  mkProduct("ANT-KX-24-100", "Antena KoneX 2.4GHz ELRS 100mm", "Antenas", "KoneX", 49, 60, 3.85),
  mkProduct("ACC-KX-RGB-LEDS", "KoneX Ultra Light RGB Leds (pack 8)", "Accesorios", "KoneX", 46, 20, 16.85),
  mkProduct("ACC-PROT-BAT-6S", "Kit protector batería 6S + strap", "Accesorios", "KoneX", 19, 15, 5.0),
  mkProduct("CAB-PIG-MMCX-RPSMA", "Pigtail MMCX a RP-SMA 90°", "Cables", "KoneX", 3, 15, 3.49),
  mkProduct("ROPA-CAM-NG-L", "Camiseta Sport KoneX · Negro L", "Ropa", "KoneX", 10, 6, 19.85),
  mkProduct("ROPA-CAM-NG-M", "Camiseta Sport KoneX · Negro M", "Ropa", "KoneX", 7, 6, 19.85),
  mkProduct("ROPA-CAM-BL-L", "Camiseta Sport KoneX · Blanco L", "Ropa", "KoneX", 10, 6, 19.85),
  mkProduct("ROPA-CAM-BL-M", "Camiseta Sport KoneX · Blanco M", "Ropa", "KoneX", 10, 6, 19.85),
  mkProduct("EMI-RM-PKT-ELRS-A", "RadioMaster Pocket ELRS · Negro", "Emisoras", "RadioMaster", 0, 4, 89.9),
  mkProduct("EMI-RM-PKT-ELRS-B", "RadioMaster Pocket ELRS · Blanco", "Emisoras", "RadioMaster", 0, 4, 89.9),
  mkProduct("EMI-RM-TX15-ELRS", "RadioMaster TX15 ELRS · Gris", "Emisoras", "RadioMaster", 3, 3, 184.9),
  mkProduct("EMI-RM-TX15-ELRS2", "RadioMaster TX15 ELRS · Azul", "Emisoras", "RadioMaster", 4, 3, 184.9),
  mkProduct("EMI-RM-TX15-GOLD", "RadioMaster TX15 MAX Gold ELRS", "Emisoras", "RadioMaster", 4, 3, 264.9),
  mkProduct("ELC-RM-RX-RP4TD", "Receptor RadioMaster RP4TD ELRS", "Electrónica", "RadioMaster", 22, 15, 26.9),
  mkProduct("DJI-O4-PRO-AU", "DJI O4 Pro Air Unit", "Vídeo", "DJI", 3, 3, 249.0),
  mkProduct("DJI-GOG-N3", "DJI Goggles N3", "Gafas FPV", "DJI", 2, 2, 269.0),
  mkProduct("DJI-OSM-NAN-STD", "DJI Osmo Nano 128GB", "Cámaras", "DJI", 2, 2, 349.0),
  mkProduct("DJI-OSM-NAN-STD2", "DJI Osmo Nano 64GB", "Cámaras", "DJI", 2, 2, 319.0),
  mkProduct("DJI-OSM-NAN-ND", "Filtros ND DJI Osmo Nano", "Accesorios", "DJI", 2, 4, 69.99),
  mkProduct("ELC-FOX-REAP-VTX", "Foxeer Reaper Extreme V3 2.5W", "Vídeo", "Foxeer", 4, 4, 64.5),
  mkProduct("ELC-SEQ-BLS-A1", "ESC Sequre Blueson A1 70A AM32", "Electrónica", "Sequre", 15, 8, 59.45),
  mkProduct("ANT-TRC-X2-AIR-DJI", "TrueRC X2-AIR 5.8 MKII (pareja)", "Antenas", "TrueRC", 1, 3, 139.5),
  mkProduct("ANT-TRC-SG-L120-LCHP", "TrueRC Singularity 5.8 Long 120mm", "Antenas", "TrueRC", 2, 4, 23.5),
  mkProduct("ANT-TRC-XAIR-MK2", "TrueRC X-AIR MKII combo HDZero", "Antenas", "TrueRC", 0, 2, 109.5),
  mkProduct("PRP-HQ-FP-5129", "HQProp FlowerPig 5129 (4 uds)", "Hélices", "HQProp", 22, 20, 3.53),
  mkProduct("PRP-HQ-J37", "HQProp Juicy J37 (4 uds)", "Hélices", "HQProp", 28, 20, 3.53),
  mkProduct("PRP-HQ-MCK", "HQProp MCK Edition (4 uds)", "Hélices", "HQProp", 44, 20, 3.53),
  mkProduct("PRP-HQ-J40-5140", "HQProp Juicy J40 5140 (4 uds)", "Hélices", "HQProp", 0, 20, 3.53),
  mkProduct("PRP-HU-R38", "HQProp HeadsUp R38 (4 uds)", "Hélices", "HQProp", 40, 20, 3.2),
  mkProduct("PRP-HQ-5137-R37", "HQProp 5137 R37 racing (4 uds)", "Hélices", "HQProp", 0, 20, 3.2),
  mkProduct("PRP-HQ-T223-PC", "HQProp Durable T2x2x3 (4 uds)", "Hélices", "HQProp", 6, 15, 2.69),
  mkProduct("PRP-GF-FREE-3", "Gemfan Freestyle 3 (4 uds)", "Hélices", "Gemfan", 45, 20, 3.53),
  mkProduct("PRP-GF-FREE-4", "Gemfan Freestyle 4 (4 uds)", "Hélices", "Gemfan", 48, 20, 3.53),
  mkProduct("PRP-GF-YUKI-5129", "Gemfan Yuki 5129 (4 uds)", "Hélices", "Gemfan", 90, 20, 3.2),
  mkProduct("PRP-GF-51275-PB", "Gemfan 5127.5 PabloFlor (4 uds)", "Hélices", "Gemfan", 89, 20, 3.2),
  mkProduct("PRP-GF-HURR-5137", "Gemfan Hurricane Max 5137 (4 uds)", "Hélices", "Gemfan", 4, 20, 3.2),
  mkProduct("PRP-GF-51466-V2", "Gemfan 51466 V2 (4 uds)", "Hélices", "Gemfan", 64, 20, 3.2),
  mkProduct("PRP-GF-22163-O3", "Gemfan 2216-3 para DJI O3/O4", "Hélices", "Gemfan", 13, 15, 3.3),
  mkProduct("PRP-ETH-P2-PCK", "Ethix P2 Pickle (4 uds)", "Hélices", "Ethix", 19, 15, 3.3),
  mkProduct("CAB-DRC-GOG-SIL", "Cable DolphinRC XT60-DC 1.25m", "Cables", "DolphinRC", 1, 6, 19.45),
  mkProduct("CAB-RNC-O4-COAX", "Cable coaxial RunCam DJI O4", "Cables", "RunCam", 0, 6, 11.9),
  mkProduct("KIT-BET-MET75-PRO-FPV", "Kit BetaFPV Meteor75 Pro completo", "Kits", "BetaFPV", 0, 3, 229.0),
  mkProduct("DRN-BET-MET75-PRO2-O4", "BetaFPV Meteor75 Pro II O4", "Drones", "BetaFPV", 0, 3, 299.0),
  mkProduct("PACK-BET-PAVO20-4S", "Pack Pavo20 Pro II 4S + LAVA", "Packs", "BetaFPV", 0, 2, 499.0),
  mkProduct("CAM-BET-C03", "Cámara BetaFPV C03 1200TVL", "Cámaras", "BetaFPV", 0, 8, 16.9),
  mkProduct("CHG-BET-6P-1S-V2", "Cargador BetaFPV 6 puertos 1S V2", "Accesorios", "BetaFPV", 0, 6, 16.9),
  mkProduct("ACC-BET-LIPOBAG", "Bolsa ignífuga LiPo BetaFPV", "Accesorios", "BetaFPV", 0, 10, 8.95),
];

// Pedidos reales de la tienda (importes con IVA incluido)
const ORDERS_SEED = [
  ["#1100", "2026-08-11", "Josep Torres Riera", 154.32, 9],
  ["#1099", "2026-08-10", "Iván González Segura", 264.9, 1],
  ["#1098", "2026-08-04", "Elias Hernandez", 252.99, 1],
  ["#1097", "2026-08-03", "Manuel Rodriguez López", 43.4, 1],
  ["#1096", "2026-07-28", "Pablo Carracedo García", 114.9, 3],
  ["#1095", "2026-07-27", "Ricardo Casanova", 164.26, 4],
  ["#1094", "2026-07-26", "Javier Fernández Blanco", 93.89, 1],
  ["#1093", "2026-07-25", "Alejandro Llorach", 93.89, 1],
  ["#1092", "2026-07-20", "Jaume Cortes", 120.18, 1],
  ["#1091", "2026-07-19", "Jose Mª Gordaliza Sobrino", 15.89, 1],
  ["#1090", "2026-07-19", "Sergio L. Schnorr Flores", 128.32, 4],
  ["#1089", "2026-07-18", "Gabriel Jiménez Rodríguez", 67.47, 2],
  ["#1088", "2026-07-15", "David De Cos Izquierdo", 360.05, 1, "UNFULFILLED"],
  ["#1087", "2026-07-15", "Javier Martín Valdivieso", 184.9, 1],
  ["#1086", "2026-07-14", "Eduardo Pérez-Malumbres", 93.89, 1],
  ["#1085", "2026-07-10", "Iván Rodrigo Porres", 10.97, 2],
  ["#1084", "2026-07-06", "Vladislav Savin", 93.89, 1],
  ["#1083", "2026-07-06", "Eric Álvarez Moleón", 93.89, 1],
  ["#1082", "2026-07-05", "Duván Felipe Winkler López", 113.49, 1],
  ["#1081", "2026-07-04", "Sergi Vilaplana Roig", 93.89, 1],
  ["#1080", "2026-07-02", "Esteban Manjon", 72.87, 3],
  ["#1079", "2026-07-02", "Francisco Boubeta", 40.92, 4],
  ["#1078", "2026-07-02", "Jesus Manuel", 27.49, 1],
  ["#1077", "2026-06-29", "Lucas Ferrin Macias", 93.89, 1],
  ["#1076", "2026-06-27", "David Pont Parra", 125.9, 2],
].map(([name, date, customer, total, items, ful]) => ({
  name, date, customer, total, items,
  fulfillment: ful || "FULFILLED",
  base: +(total / (1 + IVA / 100)).toFixed(2),
  iva: +(total - total / (1 + IVA / 100)).toFixed(2),
  canal: "Shopify",
}));

// Clientes reales, extraídos de las facturas emitidas en 2026.
//   persona:  "empresa" o "particular"
//   retiene:  practica retención de IRPF (modelo 111) en servicios
//   admin:    administración pública. Obliga a factura electrónica por FACe,
//             y sin los tres códigos DIR3 la factura se rechaza en el registro.
//   dir3:     { contable, gestor, tramitadora }
const CLIENTS_SEED = [
  {
    id: "C01", name: "Ajuntament de Begues", vat: "ESP0802000J", country: "ES",
    dir: "", cp: "08859", city: "Begues", email: "", tipo: "Administración",
    persona: "empresa", retiene: true, admin: true,
    dir3: { contable: "L01080207", gestor: "L01080207", tramitadora: "L01080207" },
  },
  {
    id: "C02", name: "Ajuntament de Tiana", vat: "ESP0828200F", country: "ES",
    dir: "Pl. Vila, 1", cp: "08391", city: "Tiana", email: "", tipo: "Administración",
    persona: "empresa", retiene: true, admin: true,
    dir3: { contable: "L01082824", gestor: "L01082824", tramitadora: "L01082824" },
  },
  {
    id: "C03", name: "Ajuntament de Reus", vat: "ESP4312500D", country: "ES",
    dir: "Pl. Mercadal, 1", cp: "43201", city: "Reus", email: "oac@reus.net",
    tipo: "Administración", persona: "empresa", retiene: true, admin: true,
    // En Reus los tres códigos son distintos: intervención contabiliza,
    // Serveis Personals recibe y Joventut paga.
    dir3: { contable: "LA0002046", gestor: "LA0001994", tramitadora: "LA0002029" },
  },
  {
    id: "C04", name: "Ajuntament de Vilafranca del Penedès", vat: "ESP0830600C", country: "ES",
    dir: "c/ de la Cort, 14", cp: "08720", city: "Vilafranca del Penedès", email: "",
    tipo: "Administración", persona: "empresa", retiene: true, admin: true,
    dir3: { contable: "", gestor: "", tramitadora: "" },
  },
  {
    id: "C05", name: "Ajuntament de Martorell", vat: "ESP0811300C", country: "ES",
    dir: "Plaça de la Vila, 46", cp: "08760", city: "Martorell", email: "",
    tipo: "Administración", persona: "empresa", retiene: true, admin: true,
    dir3: { contable: "L01081141", gestor: "L01081141", tramitadora: "L01081141" },
  },
  {
    id: "C06", name: "Servicios Audiovisuales Overon S.L.U.", vat: "ESB63879902", country: "ES",
    dir: "Avenida Diagonal, 177", cp: "08018", city: "Barcelona", email: "",
    tipo: "Productora", persona: "empresa", retiene: true, admin: false,
  },
  {
    id: "C07", name: "IHA RACE DISTRIBUTION S.L.", vat: "ESB27658780", country: "ES",
    dir: "Disem Benajarafe, 107", cp: "29790", city: "Vélez-Málaga", email: "info@iha-race.com",
    tipo: "Distribuidor", persona: "empresa", retiene: true, admin: false,
  },
  {
    // Cliente de Tenerife: sirve para no perder de vista que Canarias va sin IVA.
    id: "C08", name: "Ricardo Casanova", vat: "ES78560745J", country: "ES",
    dir: "C/ Olof Palme, 15 · Las Mercedes", cp: "38293", city: "San Cristóbal de La Laguna",
    email: "", tipo: "Particular", persona: "particular", retiene: false, admin: false,
  },
  // Cuentas mayoristas de la UE (demostración, para ver el 349 en marcha)
  { id: "C09", name: "FPV24 GmbH", vat: "DE812345678", country: "DE", dir: "Landsberger Str. 302", cp: "80687", city: "München", email: "einkauf@fpv24.de", tipo: "Distribuidor", persona: "empresa", retiene: false, demo: true },
  { id: "C10", name: "Aerial Works Lda", vat: "PT509887123", country: "PT", dir: "Rua de Cedofeita, 240", cp: "4050-174", city: "Porto", email: "geral@aerialworks.pt", tipo: "Operador", persona: "empresa", retiene: false, demo: true },
];

/* ------------------------------------------------------------------
   Catálogo de servicios — la pata profesional del negocio.
   A diferencia de los productos, aquí no hay stock ni coste unitario:
   lo que se vende son horas, plazas y jornadas.
   PRECIOS DE PARTIDA ESTIMADOS — ajústalos a tu tarifa real.
   ------------------------------------------------------------------ */
const SERVICES_SEED = [
  { id: "FOR-A2", name: "Curso de piloto de dron A2 · Reglamento (UE) 2019/947", unidad: "plaza", price: 180, desc: "Formación teórica, examen y prácticas de vuelo", exento: false },
  { id: "FOR-STS", name: "Curso STS-ES-01 / STS-ES-02 · categoría específica", unidad: "plaza", price: 320, desc: "Habilitación para escenarios estándar nacionales", exento: false },
  { id: "TAL-FPV-INI", name: "Taller de iniciación al vuelo FPV", unidad: "jornada", price: 450, desc: "4 h · grupo de hasta 8 personas · material incluido", exento: false },
  { id: "TAL-FPV-EMP", name: "Taller FPV para empresas · jornada completa", unidad: "jornada", price: 780, desc: "8 h · hasta 12 participantes · simulador y vuelo real", exento: false },
  { id: "TAL-MONT", name: "Taller de montaje y reparación de drones FPV", unidad: "jornada", price: 520, desc: "6 h · soldadura, configuración de FC y puesta a punto", exento: false },
  { id: "SRV-INSTR", name: "Instrucción de vuelo individual", unidad: "hora", price: 55, desc: "Sesión personalizada con instructor", exento: false },
  { id: "SRV-CONS", name: "Consultoría operacional y redacción de SORA", unidad: "hora", price: 75, desc: "Análisis de riesgo y documentación para AESA", exento: false },
  { id: "SRV-DESP", name: "Desplazamiento y montaje de circuito", unidad: "servicio", price: 120, desc: "Transporte de material y preparación del espacio", exento: false },
];

// Facturas de mercancía mayorista. B-2026-001 es real; las dos de la UE son
// de demostración y sirven para ver el modelo 349 funcionando.
const B2B_SEED = [
  ["B-2026-001", "C07", "2026-06-01", [["BAT-KX-6S-1600", 10, 4], ["FRM-KX-STR-V3", 2, 0], ["ELC-SEQ-BLS-A1", 1, 0]]],
  ["B-2026-002", "C09", "2026-06-10", [["MTR-KX-2207-2100", 100, 10], ["PRP-GF-FREE-4", 150, 12]], "Pendiente"],
  ["B-2026-003", "C10", "2026-06-30", [["FRM-KX-STR-V3", 20, 6], ["ANT-KX-24-75", 80, 8]], "Pendiente"],
];

// Facturas de servicios ya emitidas en 2026, con los importes reales.
// Formato: [nº, cliente, fecha, [[refServicio, cantidad, precio, dto]], estado, detalle]
// El precio viaja en la propia factura y no en el catálogo: cada taller se
// negocia aparte, así que el catálogo solo sirve para prerrellenar.
const SERV_SEED = [
  ["T-001", "C01", "2026-05-22", [["TAL-JOR", 1, 850, 0]]],
  ["S-001", "C06", "2026-05-18", [["SRV-OPDRON", 2, 500, 0], ["SRV-DESP", 1, 50, 0]], "Pagada", "Dron Final Four Euroleague Basket · 07 i 09/05/2026"],
  ["T-002", "C02", "2026-07-17", [["TAL-JOR", 1, 1050, 0]]],
  ["T-003", "C03", "2026-07-18", [["TAL-PROG", 1, 2700, 0]], "Pagada", "Programa Planet Estiu"],
  ["T-004", "C04", "2026-07-30", [["TAL-JOR", 1, 1420, 0]]],
  ["T-005", "C05", "2026-07-30", [["TAL-SET", 1, 1673.55, 0]], "Pagada", "Dies 13, 14, 15, 16 i 17 de juliol · 10:00 a 13:00"],
  ["T-006", "C05", "2026-07-30", [["TAL-SET", 1, 1673.55, 0]], "Pendiente", "Dies 27, 28, 29, 30 i 31 de juliol · 10:00 a 13:00"],
];

const PURCHASES_SEED = [
  { id: "PR-0031", prov: "T-Motor Europe BV", vat: "NL812993004B01", date: "2026-01-09", concepto: "Bobinado y campanas motores 2207", base: 4820.0, ivaRate: 0, estado: "Pagada" },
  { id: "PR-0032", prov: "Carbon Works SL", vat: "ESB08442117", date: "2026-01-27", concepto: "Placas carbono 3K frames Stretch V3", base: 3140.5, ivaRate: 21, estado: "Pagada" },
  { id: "PR-0033", prov: "RadioMaster HK Ltd", vat: "—", date: "2026-02-14", concepto: "Emisoras TX15 y Pocket (importación)", base: 6265.0, ivaRate: 21, estado: "Pagada" },
  { id: "PR-0034", prov: "Gestoria Vallès Assessors", vat: "ESB61220034", date: "2026-02-28", concepto: "Asesoría fiscal y laboral T1", base: 690.0, ivaRate: 21, estado: "Pagada" },
  { id: "PR-0035", prov: "DJI Europe BV", vat: "NL823456781B01", date: "2026-03-12", concepto: "O4 Pro Air Unit, Goggles N3, Osmo Nano", base: 5340.0, ivaRate: 0, estado: "Pagada" },
  { id: "PR-0036", prov: "Packlink Logistics", vat: "ESB85117744", date: "2026-03-31", concepto: "Envíos y embalaje T1", base: 1128.4, ivaRate: 21, estado: "Pagada" },
  { id: "PR-0037", prov: "Gemfan / HQProp Trading", vat: "—", date: "2026-04-15", concepto: "Hélices 5\" surtido temporada", base: 2158.0, ivaRate: 21, estado: "Pagada" },
  { id: "PR-0038", prov: "Cellpro Batteries GmbH", vat: "DE299881230", date: "2026-04-29", concepto: "Celdas LiPo 6S — pedido marco", base: 7420.0, ivaRate: 0, estado: "Pagada" },
  { id: "PR-0039", prov: "Shopify International Ltd", vat: "IE3347697KH", date: "2026-05-31", concepto: "Suscripción Basic + comisiones", base: 512.4, ivaRate: 0, estado: "Pagada" },
  { id: "PR-0040", prov: "Endesa Energía", vat: "ESA81948077", date: "2026-05-31", concepto: "Suministro nave industrial T2", base: 842.7, ivaRate: 21, estado: "Pagada" },
  { id: "PR-0041", prov: "BetaFPV Technology", vat: "—", date: "2026-06-24", concepto: "Whoops, packs y LAVA II", base: 4963.2, ivaRate: 21, estado: "Pagada" },
  { id: "PR-0042", prov: "Carbon Works SL", vat: "ESB08442117", date: "2026-07-08", concepto: "Frames Stretch V3 reposición", base: 2280.0, ivaRate: 21, estado: "Pagada" },
  { id: "PR-0043", prov: "Packlink Logistics", vat: "ESB85117744", date: "2026-07-30", concepto: "Envíos y embalaje T2", base: 1394.6, ivaRate: 21, estado: "Pendiente" },
  { id: "PR-0044", prov: "TrueRC Canada", vat: "—", date: "2026-08-07", concepto: "Antenas X2-AIR y Singularity", base: 1180.0, ivaRate: 21, estado: "Pendiente" },
];

/* ==================================================================
   Utilidades
   ================================================================== */

const eur = (n) =>
  new Intl.NumberFormat("es-ES", { style: "currency", currency: "EUR" }).format(Number(n) || 0);

const fecha = (iso) =>
  new Date(iso + "T00:00:00").toLocaleDateString("es-ES", { day: "2-digit", month: "short", year: "numeric" });

const MESES = ["Ene", "Feb", "Mar", "Abr", "May", "Jun", "Jul", "Ago", "Sep", "Oct", "Nov", "Dic"];
const trimestreDe = (iso) => Math.ceil(Number(iso.slice(5, 7)) / 3);

const round2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;

const sumaDias = (iso, dias) => {
  const d = new Date(iso + "T00:00:00");
  d.setDate(d.getDate() + Number(dias || 0));
  return d.toISOString().slice(0, 10);
};

/* ==================================================================
   MOTOR FISCAL
   Dos ejes que se deciden por separado y que mucha gente confunde:

   · IVA — depende de dónde se localiza la operación. No se trata igual
     mandar una batería a Múnich (entrega de bienes, art. 25) que dar un
     curso a esa misma empresa (prestación de servicios, art. 69.Uno.1º).
     La primera es una entrega intracomunitaria exenta; la segunda ni
     siquiera está sujeta en España.

   · IRPF — solo aparece en la actividad profesional, es decir en la
     formación y los servicios, y solo cuando el destinatario es
     empresario, profesional o administración establecido en España.
     Es el cliente quien retiene el 15%, lo ingresa con su modelo 111 y
     lo declara en el 190; en la factura únicamente se resta del total.
     Nunca se retiene a un particular ni a un cliente extranjero, y
     nunca en la venta de mercancía, que es actividad empresarial.
   ================================================================== */

const regimenFiscal = (client, tipo, opts) => {
  const o = opts || {};
  const pais = ((client && client.country) || "ES").toUpperCase();
  const servicios = tipo === "servicios";
  const conVat = !!(client && client.vat && pais !== "ES");
  const esUE = UE.has(pais);

  let ivaRate = IVA;
  let ivaClave = "general";
  let ivaEtiqueta = `IVA ${IVA}%`;
  let ivaNota = "";

  const fuera = territorioDe(client);

  if (pais === "ES") {
    if (fuera) {
      // Canarias, Ceuta y Melilla: el IVA no se aplica ahí. Facturar con el 21%
      // a un cliente de Tenerife es cobrarle de más y declararlo mal.
      ivaRate = 0;
      ivaClave = "fuera-tai";
      ivaEtiqueta = `Sin IVA · ${fuera}`;
      ivaNota =
        `Operación no sujeta al IVA por realizarse fuera del territorio de aplicación del impuesto (${fuera}), ` +
        "art. 3 de la Ley 37/1992. " +
        (servicios ? "Tributa por IGIC o IPSI según el régimen del destinatario." : "A la entrada de la mercancía se liquida el IGIC o IPSI correspondiente.");
    } else if (servicios && o.exento) {
      ivaRate = 0;
      ivaClave = "exento";
      ivaEtiqueta = "Exento";
      ivaNota = "Operación exenta de IVA por tratarse de enseñanza, art. 20.Uno.9º de la Ley 37/1992.";
    }
  } else if (esUE && conVat) {
    ivaRate = 0;
    if (servicios) {
      ivaClave = "isp-servicios";
      ivaEtiqueta = "No sujeto · ISP";
      ivaNota =
        "Servicio localizado en la sede del destinatario, art. 69.Uno.1º de la Ley 37/1992. " +
        "Inversión del sujeto pasivo conforme al art. 196 de la Directiva 2006/112/CE. Se declara en el modelo 349 con clave S.";
    } else {
      ivaClave = "intra-bienes";
      ivaEtiqueta = "Intracomunitario 0%";
      ivaNota =
        "Entrega intracomunitaria de bienes exenta, art. 25 de la Ley 37/1992. " +
        "Inversión del sujeto pasivo: el impuesto lo liquida el destinatario. Se declara en el modelo 349 con clave E.";
    }
  } else if (esUE) {
    ivaNota =
      "Cliente de la UE sin VAT intracomunitario válido en el VIES: se repercute el IVA español. " +
      "Si las ventas B2C a la UE superan los 10.000 € anuales, la operación pasa al régimen OSS con el tipo del país de destino.";
  } else {
    ivaRate = 0;
    if (servicios) {
      ivaClave = "no-sujeto";
      ivaEtiqueta = "No sujeto";
      ivaNota = "Servicio no sujeto al IVA español por las reglas de localización de los arts. 69 y 70 de la Ley 37/1992.";
    } else {
      ivaClave = "exportacion";
      ivaEtiqueta = "Exportación 0%";
      ivaNota = "Exportación de bienes exenta, art. 21 de la Ley 37/1992.";
    }
  }

  // Retención de IRPF: solo actividad profesional a retenedor español.
  const puedeRetener = servicios && pais === "ES" && !!(client && client.retiene);
  const irpfRate = puedeRetener ? Number(o.irpf === undefined ? 15 : o.irpf) : 0;
  const irpfNota = puedeRetener
    ? `Retención de IRPF del ${irpfRate}% sobre la base imponible, art. 95 del Reglamento del IRPF. ` +
      "El importe retenido lo ingresa el destinatario mediante el modelo 111."
    : servicios && pais === "ES"
    ? "Cliente no obligado a retener: no se practica retención de IRPF."
    : "";

  return {
    ivaRate, ivaClave, ivaEtiqueta, ivaNota,
    irpfRate, irpfNota, puedeRetener,
    intra: ivaClave === "intra-bienes" || ivaClave === "isp-servicios",
    clave349: ivaClave === "intra-bienes" ? "E" : ivaClave === "isp-servicios" ? "S" : null,
  };
};

// El importe de línea se redondea antes de sumar, para que lo que ve el
// cliente cuadre al céntimo con la base imponible y no aparezcan esas
// diferencias de un céntimo que huelen a factura mal hecha.
const importeLinea = (l) => round2(l.qty * l.price * (1 - (l.dto || 0) / 100));

const calcTotales = (lineas, reg) => {
  const bruto = round2(lineas.reduce((s, l) => s + round2(l.qty * l.price), 0));
  const base = round2(lineas.reduce((s, l) => s + importeLinea(l), 0));
  const dto = round2(bruto - base);
  const iva = round2((base * reg.ivaRate) / 100);
  const irpf = round2((base * reg.irpfRate) / 100);
  return { bruto, dto, base, iva, irpf, total: round2(base + iva - irpf) };
};

// Numeración correlativa por serie, calculada sobre lo ya emitido.
// Contar el array entero rompía en cuanto convivían dos series.
const siguienteNumero = (docs, serie, year) => {
  const S = SERIES[serie];
  const max = docs.reduce((m, d) => {
    const hit = S.patron.exec(d.num || "");
    return hit ? Math.max(m, Number(hit[1]) || 0) : m;
  }, 0);
  return S.formato(max + 1, year);
};

// Deduce a qué serie pertenece un número ya emitido, para que las facturas
// históricas sepan de dónde vienen sin tener que anotarlo a mano.
const serieDe = (num) => {
  const clave = Object.keys(SERIES).find((k) => SERIES[k].patron.test(num || ""));
  return clave || "bienes";
};

const buildB2B = ([num, clientId, date, lineas, estado], products, clients) => {
  const client = clients.find((c) => c.id === clientId);
  const reg = regimenFiscal(client, "bienes", {});
  const items = lineas.map(([sku, qty, dto]) => {
    const p = products.find((x) => x.sku === sku);
    return { ref: sku, sku, name: p.name, qty, price: p.b2b, dto, unidad: "ud." };
  });
  return {
    num, clientId, date, items, estado: estado || "Pagada", canal: "B2B",
    tipo: "bienes", serie: serieDe(num),
    vence: sumaDias(date, EMISOR_INICIAL.vencimiento), ...reg, ...calcTotales(items, reg),
  };
};

const buildServicio = ([num, clientId, date, lineas, estado, detalle], services, clients, irpfTipo) => {
  const client = clients.find((c) => c.id === clientId);
  const exento = lineas.some(([id]) => {
    const s = services.find((x) => x.id === id);
    return s && s.exento;
  });
  const reg = regimenFiscal(client, "servicios", { exento, irpf: irpfTipo });
  const items = lineas.map(([id, qty, price, dto], i) => {
    const s = services.find((x) => x.id === id) || {};
    return {
      ref: id, sku: id, name: s.name || id,
      // El detalle de la primera línea es el que describe el encargo concreto
      // (las fechas del taller, el evento retransmitido…).
      desc: i === 0 && detalle ? detalle : s.desc,
      qty, price, dto: dto || 0, unidad: s.unidad || "servicio",
    };
  });
  return {
    num, clientId, date, items, estado: estado || "Pagada",
    canal: serieDe(num) === "streaming" ? "Streaming" : "Talleres",
    tipo: "servicios", serie: serieDe(num), exento,
    vence: sumaDias(date, EMISOR_INICIAL.vencimiento),
    ...reg, ...calcTotales(items, reg),
  };
};

/* ==================================================================
   Piezas de UI
   ================================================================== */

const Badge = ({ estado }) => {
  const map = {
    Pagada: "bg-emerald-950 text-emerald-300 border-emerald-800",
    PAID: "bg-emerald-950 text-emerald-300 border-emerald-800",
    Pendiente: "bg-amber-950 text-amber-300 border-amber-800",
    UNFULFILLED: "bg-amber-950 text-amber-300 border-amber-800",
    FULFILLED: "bg-slate-800 text-slate-400 border-slate-700",
    Borrador: "bg-slate-800 text-slate-400 border-slate-700",
  };
  const label = { UNFULFILLED: "Sin enviar", FULFILLED: "Enviado", PAID: "Cobrado" }[estado] || estado;
  return (
    <span className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-medium ${map[estado] || map.Borrador}`}>
      <span className="h-1 w-1 rounded-full bg-current" />
      {label}
    </span>
  );
};

const Card = ({ children, className = "" }) => (
  <div className={`rounded-xl border border-slate-800 bg-slate-900 ${className}`}>{children}</div>
);

const Field = ({ label, children, hint }) => (
  <label className="block">
    <span className="mb-1.5 block text-xs font-medium uppercase tracking-wide text-slate-400">{label}</span>
    {children}
    {hint && <span className="mt-1 block text-xs text-slate-500">{hint}</span>}
  </label>
);

const inputCls =
  "w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 placeholder-slate-600 outline-none focus:border-cyan-500 focus:ring-2 focus:ring-cyan-900";

const Btn = ({ children, variant = "primary", className = "", ...rest }) => {
  const styles = {
    primary: "bg-cyan-600 text-white hover:bg-cyan-500",
    ghost: "border border-slate-700 bg-slate-900 text-slate-300 hover:border-slate-600 hover:text-white",
    subtle: "bg-slate-800 text-slate-200 hover:bg-slate-700",
    shop: "bg-emerald-700 text-white hover:bg-emerald-600",
    danger: "border border-rose-900 bg-rose-950 text-rose-300 hover:bg-rose-900",
  };
  return (
    <button
      {...rest}
      className={`inline-flex items-center justify-center gap-2 rounded-lg px-3.5 py-2 text-sm font-medium transition-colors focus:outline-none focus:ring-2 focus:ring-cyan-500 focus:ring-offset-2 focus:ring-offset-slate-950 disabled:cursor-not-allowed disabled:opacity-40 ${styles[variant]} ${className}`}
    >
      {children}
    </button>
  );
};

const Modal = ({ title, onClose, children }) => (
  <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-slate-950 bg-opacity-80 p-4 sm:items-center">
    <div className="w-full max-w-lg rounded-xl border border-slate-800 bg-slate-900 shadow-2xl">
      <div className="flex items-center justify-between border-b border-slate-800 px-5 py-4">
        <h3 className="text-base font-semibold text-white">{title}</h3>
        <button onClick={onClose} aria-label="Cerrar" className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white">
          <X size={18} />
        </button>
      </div>
      <div className="px-5 py-5">{children}</div>
    </div>
  </div>
);

/* ------------------------- Gráfico ------------------------- */

function RevenueChart({ online, b2b, serv, compras }) {
  const [hover, setHover] = useState(null);
  const sv = serv || Array(12).fill(0);
  const max = Math.max(...online.map((v, i) => v + b2b[i] + sv[i]), ...compras, 1);
  const W = 720, H = 240, padL = 52, padB = 28, padT = 14;
  const innerW = W - padL - 12, innerH = H - padB - padT;
  const step = innerW / 12;
  const y = (v) => padT + innerH - (v / max) * innerH;
  const h = (v) => Math.max(innerH - (y(v) - padT), 0);

  return (
    <div className="relative">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="Ventas online, mayoristas y compras por mes">
        {[0, 0.25, 0.5, 0.75, 1].map((f) => (
          <g key={f}>
            <line x1={padL} x2={W - 12} y1={y(max * f)} y2={y(max * f)} stroke="#1e293b" strokeWidth="1" />
            <text x={padL - 8} y={y(max * f) + 4} textAnchor="end" fontSize="10" fill="#64748b" fontFamily="ui-monospace, monospace">
              {Math.round((max * f) / 1000)}k
            </text>
          </g>
        ))}
        {online.map((v, i) => {
          const x = padL + i * step;
          const bw = step * 0.34;
          const act = hover === i;
          const hOnline = h(v), hB2B = h(b2b[i]), hServ = h(sv[i]);
          return (
            <g key={i} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)}>
              <rect x={x} y={padT} width={step} height={innerH} fill={act ? "#0f172a" : "transparent"} />
              <rect x={x + step * 0.14} y={padT + innerH - hB2B} width={bw} height={hB2B} rx="2" fill="#155e75" />
              <rect x={x + step * 0.14} y={padT + innerH - hB2B - hOnline} width={bw} height={hOnline} rx="2" fill="#06b6d4" />
              <rect x={x + step * 0.14} y={padT + innerH - hB2B - hOnline - hServ} width={bw} height={hServ} rx="3" fill="#34d399" />
              <rect x={x + step * 0.52} y={y(compras[i])} width={bw} height={h(compras[i])} rx="3" fill="#334155" />
              <text x={x + step / 2} y={H - 8} textAnchor="middle" fontSize="10" fill={act ? "#e2e8f0" : "#64748b"} fontFamily="ui-monospace, monospace">
                {MESES[i]}
              </text>
            </g>
          );
        })}
      </svg>
      <div className="mt-1 flex flex-wrap items-center gap-4 text-xs text-slate-400">
        <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-sm bg-cyan-500" /> Tienda online</span>
        <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-sm bg-cyan-900" /> Mayorista B2B</span>
        <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-sm bg-emerald-400" /> Formación</span>
        <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-sm bg-slate-600" /> Compras</span>
        {hover !== null && (
          <span className="ml-auto font-mono tabular-nums text-slate-200">
            {MESES[hover]} · online {eur(online[hover])} · B2B {eur(b2b[hover])} · formación {eur(sv[hover])}
          </span>
        )}
      </div>
    </div>
  );
}

/* ------------------------- Factura en papel ------------------------- */

function InvoicePaper({ inv, client, emisor, compact = false }) {
  if (!inv || !client) return null;
  const em = emisor || EMISOR_INICIAL;
  const servicios = inv.tipo === "servicios";
  const rect = !!inv.rectifica;
  const titulo = rect ? "Factura rectificativa" : "Factura";

  return (
    <div className={`bg-white text-slate-900 ${compact ? "p-6" : "p-10"}`}>
      <div className="flex items-start justify-between border-b-2 border-slate-900 pb-5">
        <div>
          <KonexLogo variant="paper" size="md" />
          <p className="mt-3 text-xs leading-relaxed text-slate-600">
            <span className="font-medium text-slate-800">{em.nombre}</span> · NIF {em.nif}<br />
            {em.dir}<br />
            {em.cp}<br />
            {em.provincia}<br />
            {em.email} · {em.telefono}<br />
            {em.web}
          </p>
        </div>
        <div className="text-right">
          <p className="text-xs font-semibold uppercase tracking-widest text-slate-500">{titulo}</p>
          <p className="font-mono text-lg font-bold tabular-nums">{inv.num}</p>
          <p className="mt-2 text-xs text-slate-600">
            Fecha de emisión<br />
            <span className="font-medium text-slate-900">{fecha(inv.date)}</span>
          </p>
          {inv.vence && !rect && (
            <p className="mt-1.5 text-xs text-slate-600">
              Vencimiento<br />
              <span className="font-medium text-slate-900">{fecha(inv.vence)}</span>
            </p>
          )}
        </div>
      </div>

      {rect && (
        <div className="mt-4 rounded border border-slate-300 bg-slate-50 px-3 py-2 text-xs text-slate-700">
          Rectifica la factura <span className="font-mono font-semibold">{inv.rectifica}</span>
          {inv.motivo ? ` · Motivo: ${inv.motivo}` : ""}. Emitida conforme al art. 15 del RD 1619/2012.
        </div>
      )}

      <div className="mt-6 grid grid-cols-2 gap-6 text-xs">
        <div>
          <p className="mb-1 font-semibold uppercase tracking-widest text-slate-500">Facturar a</p>
          <p className="text-sm font-semibold">{client.name}</p>
          <p className="text-slate-600">
            {client.persona === "particular" ? "NIF" : "VAT / NIF"}: <span className="font-mono">{client.vat}</span><br />
            {client.dir ? <>{client.dir}<br /></> : null}
            {client.cp ? client.cp + " " : ""}{client.city} · {client.country}<br />
            {client.email}
          </p>
          {client.admin && client.dir3 && (
            <div className="mt-2 border-t border-slate-200 pt-2">
              <p className="font-semibold uppercase tracking-widest text-slate-500">Codis DIR3</p>
              <p className="font-mono text-slate-600">
                Oficina comptable: {client.dir3.contable || "—"}<br />
                Òrgan gestor: {client.dir3.gestor || "—"}<br />
                Unitat tramitadora: {client.dir3.tramitadora || "—"}
              </p>
            </div>
          )}
        </div>
        <div className="text-right">
          <p className="mb-1 font-semibold uppercase tracking-widest text-slate-500">Régimen fiscal</p>
          <p className="text-sm font-semibold">
            {inv.ivaClave === "intra-bienes"
              ? "Entrega intracomunitaria"
              : inv.ivaClave === "isp-servicios"
              ? "Servicio intracomunitario"
              : inv.ivaClave === "exportacion"
              ? "Exportación"
              : inv.ivaClave === "exento"
              ? "Exento de IVA"
              : inv.ivaClave === "no-sujeto"
              ? "No sujeto"
              : "Régimen general"}
          </p>
          <p className="text-slate-600">{inv.ivaEtiqueta}</p>
          <p className="mt-1 text-slate-500">
            {servicios
              ? inv.irpfRate > 0
                ? `Actividad profesional · retención ${inv.irpfRate}%`
                : "Actividad profesional"
              : "Tarifa mayorista"}
          </p>
        </div>
      </div>

      <table className="mt-6 w-full text-xs">
        <thead>
          <tr className="border-b border-slate-300 text-left uppercase tracking-widest text-slate-500">
            <th className="py-2 font-semibold">{servicios ? "Ref." : "SKU"}</th>
            <th className="py-2 font-semibold">{servicios ? "Concepto" : "Descripción"}</th>
            <th className="py-2 text-right font-semibold">{servicios ? "Cant." : "Uds."}</th>
            <th className="py-2 text-right font-semibold">Precio</th>
            <th className="py-2 text-right font-semibold">Dto.</th>
            <th className="py-2 text-right font-semibold">Importe</th>
          </tr>
        </thead>
        <tbody>
          {inv.items.map((l, i) => (
            <tr key={i} className="border-b border-slate-100 align-top">
              <td className="py-2 pr-2 font-mono text-slate-500">{l.ref || l.sku}</td>
              <td className="py-2 pr-3">
                {l.name}
                {l.desc && <span className="block text-slate-500">{l.desc}</span>}
              </td>
              <td className="py-2 text-right font-mono tabular-nums">
                {l.qty}
                {l.unidad && l.unidad !== "ud." && <span className="ml-1 text-slate-500">{l.unidad}</span>}
              </td>
              <td className="py-2 text-right font-mono tabular-nums">{eur(l.price)}</td>
              <td className="py-2 text-right font-mono tabular-nums">{l.dto ? `${l.dto}%` : "—"}</td>
              <td className="py-2 text-right font-mono font-medium tabular-nums">{eur(importeLinea(l))}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="mt-5 flex justify-end">
        <div className="w-80 space-y-1.5 text-xs">
          <div className="flex justify-between text-slate-600"><span>Subtotal</span><span className="font-mono tabular-nums">{eur(inv.bruto)}</span></div>
          {inv.dto > 0 && (
            <div className="flex justify-between text-slate-600"><span>Descuentos</span><span className="font-mono tabular-nums">−{eur(inv.dto)}</span></div>
          )}
          <div className="flex justify-between border-t border-slate-200 pt-1.5 font-medium">
            <span>Base imponible</span><span className="font-mono tabular-nums">{eur(inv.base)}</span>
          </div>
          <div className="flex justify-between text-slate-600">
            <span>{inv.ivaRate > 0 ? `IVA ${inv.ivaRate}%` : inv.ivaEtiqueta}</span>
            <span className="font-mono tabular-nums">{eur(inv.iva)}</span>
          </div>
          {inv.irpfRate > 0 && (
            <div className="flex justify-between text-slate-600">
              <span>Retención IRPF {inv.irpfRate}%</span>
              <span className="font-mono tabular-nums">−{eur(inv.irpf)}</span>
            </div>
          )}
          <div className="mt-2 flex justify-between border-t-2 border-slate-900 pt-2 text-base font-bold">
            <span>{inv.irpfRate > 0 ? "Total a percibir" : "Total"}</span>
            <span className="font-mono tabular-nums">{eur(inv.total)}</span>
          </div>
          {inv.irpfRate > 0 && (
            <p className="pt-1 text-right text-slate-500">
              Importe retenido por el cliente: {eur(inv.irpf)}
            </p>
          )}
        </div>
      </div>

      <div className="mt-8 border-t border-slate-200 pt-4 text-xs leading-relaxed text-slate-500">
        <p>
          <span className="font-semibold text-slate-700">Forma de pago:</span> transferencia a {em.vencimiento} días
          {em.iban
            ? ` · ${em.banco || "Banco"} · IBAN ${em.iban}${em.bic ? " · BIC " + em.bic : ""}`
            : " · falta configurar el IBAN en los datos de facturación"}
        </p>
        {inv.ivaNota && <p className="mt-1">{inv.ivaNota}</p>}
        {inv.irpfRate > 0 && (
          <p className="mt-1">
            Retención del {inv.irpfRate}% a cuenta del IRPF practicada conforme al art. 95 del RD 439/2007. El destinatario
            ingresa la retención mediante el modelo 111 y la informa en el resumen anual 190.
          </p>
        )}
        <p className="mt-1">
          {servicios
            ? "Las plazas se confirman con la aceptación de esta factura. Las cancelaciones con menos de 7 días de antelación no admiten reembolso, pero sí cambio de fecha."
            : "Garantía de 24 meses en componentes. Las baterías LiPo no admiten devolución una vez cicladas."}
        </p>
      </div>
    </div>
  );
}

/* ==================================================================
   Aplicación
   ================================================================== */

export default function KonexERP() {
  const [module, setModule] = useState("dashboard");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [periodo, setPeriodo] = useState("año");
  const [busqueda, setBusqueda] = useState("");

  const [emisor, setEmisor] = usePersistido("emisor", EMISOR_INICIAL);
  const [clients, setClients] = usePersistido("clientes", CLIENTS_SEED);
  const [products, setProducts] = usePersistido("productos", PRODUCTS_SEED);
  const [services, setServices] = usePersistido("servicios", SERVICES_SEED);
  const [purchases] = useState(PURCHASES_SEED);
  const [orders, setOrders] = usePersistido("pedidos", ORDERS_SEED);
  const [sales, setSales] = usePersistido("facturas", () => [
    ...SERV_SEED.map((s) => buildServicio(s, SERVICES_SEED, CLIENTS_SEED, 15)),
    ...B2B_SEED.map((s) => buildB2B(s, PRODUCTS_SEED, CLIENTS_SEED)),
  ].sort((a, b) => (a.date < b.date ? 1 : -1)));

  const [facturaTab, setFacturaTab] = useState("emitidas");
  const [filtroTipo, setFiltroTipo] = useState("todas");
  const [preview, setPreview] = useState(null);
  const [modal, setModal] = useState(null);

  // ---- estado de la conexión Shopify ----
  const [sync, setSync] = useState({ estado: "snapshot", ts: SHOP.snapshot, msg: "", paso: "" });
  const [diffs, setDiffs] = useState(null);
  const [pushing, setPushing] = useState(null);

  const hoy = new Date().toISOString().slice(0, 10);
  const EJERCICIO = 2026;

  // Dos borradores en paralelo: cambiar de mercancía a formación y volver
  // no debe borrar lo que ya habías escrito.
  const [draft, setDraft] = useState({
    serie: "talleres",
    tipo: "servicios",
    clientId: "C01",
    date: hoy,
    irpf: 15,
    items: [{ productId: "MTR-KX-2207-2100", qty: 20, dto: 0 }],
    itemsServ: [
      { ref: "TAL-JOR", name: SERVICES_SEED[0].name, desc: SERVICES_SEED[0].desc, qty: 1, price: SERVICES_SEED[0].price, dto: 0, unidad: "servei", exento: false },
    ],
  });

  const esServicio = draft.tipo === "servicios";
  const draftClient = clients.find((c) => c.id === draft.clientId);

  const draftItems = esServicio
    ? draft.itemsServ.map((l) => ({ ...l, sku: l.ref }))
    : draft.items.map((l) => {
        const p = products.find((x) => x.sku === l.productId) || products[0];
        return { ...l, ref: p.sku, sku: p.sku, name: p.name, price: p.b2b, unidad: "ud." };
      });

  const draftExento = esServicio && draft.itemsServ.some((l) => l.exento);
  const draftReg = regimenFiscal(draftClient, draft.tipo, { exento: draftExento, irpf: draft.irpf });
  const draftTot = calcTotales(draftItems, draftReg);
  const draftNum = siguienteNumero(sales, draft.serie, EJERCICIO);
  const draftInvoice = {
    num: draftNum,
    date: draft.date,
    vence: sumaDias(draft.date, emisor.vencimiento),
    tipo: draft.tipo,
    serie: draft.serie,
    items: draftItems,
    exento: draftExento,
    ...draftReg,
    ...draftTot,
  };

  /* -------------------- Sincronización con Shopify -------------------- */

  const askShopify = async (instruccion) => {
    const res = await fetch(API_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: "claude-sonnet-4-6",
        max_tokens: 1000,
        messages: [{ role: "user", content: instruccion }],
        mcp_servers: [{ type: "url", url: SHOP.mcp, name: "shopify" }],
      }),
    });
    if (!res.ok) throw new Error(`La API respondió ${res.status}`);
    const data = await res.json();
    const texto = (data.content || []).filter((b) => b.type === "text").map((b) => b.text).join("\n");
    const limpio = texto.replace(/```json|```/g, "").trim();
    const ini = limpio.indexOf("{"), fin = limpio.lastIndexOf("}");
    if (ini === -1 || fin === -1) throw new Error("Shopify no devolvió datos legibles");
    return JSON.parse(limpio.slice(ini, fin + 1));
  };

  const sincronizar = async () => {
    setSync({ estado: "cargando", ts: sync.ts, msg: "", paso: "Leyendo catálogo…" });
    try {
      const cat = await askShopify(
        'Usa search_products para leer los 40 productos actualizados más recientemente de la tienda Shopify conectada. ' +
        'Responde SOLO con JSON compacto, sin explicaciones ni backticks, con este formato exacto: ' +
        '{"p":[["SKU",precio,stock],...]}. Una entrada por variante, usando el SKU de la variante, ' +
        'el precio como número y inventoryQuantity como stock.'
      );

      setSync((s) => ({ ...s, paso: "Leyendo pedidos…" }));
      const ped = await askShopify(
        'Usa list-orders para leer los 20 pedidos más recientes. Responde SOLO con JSON compacto, ' +
        'sin explicaciones ni backticks: {"o":[["#1100","2026-08-11","Nombre cliente",154.32,"FULFILLED"],...]}. ' +
        'La fecha en formato AAAA-MM-DD, el total como número y el estado de envío como quinto elemento.'
      );

      // Reconciliación de catálogo
      const shopMap = new Map((cat.p || []).map(([sku, precio, stock]) => [sku, { precio: +precio, stock: +stock }]));
      const cambios = [];
      products.forEach((p) => {
        const s = shopMap.get(p.sku);
        if (!s) return;
        if (s.stock !== p.stock || Math.abs(s.precio - p.pvp) > 0.005) {
          cambios.push({ sku: p.sku, name: p.name, erpStock: p.stock, shopStock: s.stock, erpPvp: p.pvp, shopPvp: s.precio });
        }
      });
      const nuevos = [...shopMap.keys()].filter((sku) => !products.some((p) => p.sku === sku));

      // Pedidos que aún no están en el ERP
      const conocidos = new Set(orders.map((o) => o.name));
      const nuevosPedidos = (ped.o || [])
        .filter(([name]) => !conocidos.has(name))
        .map(([name, date, customer, total, ful]) => ({
          name, date, customer, total: +total, items: 1, fulfillment: ful || "FULFILLED",
          base: +(+total / (1 + IVA / 100)).toFixed(2),
          iva: +(+total - +total / (1 + IVA / 100)).toFixed(2),
          canal: "Shopify",
        }));

      setDiffs({ cambios, nuevos, nuevosPedidos });
      setSync({ estado: "ok", ts: new Date().toISOString(), msg: "", paso: "" });
    } catch (e) {
      setSync({ estado: "error", ts: sync.ts, msg: e.message || "Error de conexión", paso: "" });
    }
  };

  const aplicarCambios = () => {
    if (!diffs) return;
    setProducts((prev) =>
      prev.map((p) => {
        const c = diffs.cambios.find((x) => x.sku === p.sku);
        if (!c) return p;
        const neto = c.shopPvp / (1 + IVA / 100);
        return { ...p, stock: c.shopStock, pvp: c.shopPvp, neto: +neto.toFixed(2), b2b: +(neto * 0.8).toFixed(2) };
      })
    );
    setOrders((prev) => [...diffs.nuevosPedidos, ...prev]);
    setDiffs({ ...diffs, cambios: [], nuevosPedidos: [] });
  };

  const enviarStockAShopify = async (p) => {
    setPushing({ sku: p.sku, estado: "cargando" });
    try {
      await askShopify(
        `En la tienda Shopify conectada, localiza la variante con SKU exacto "${p.sku}". ` +
        `Consulta get-inventory-levels para obtener inventoryItemId, locationId y la cantidad actual, ` +
        `y después usa set-inventory para dejar la cantidad disponible en ${p.stock}, pasando la cantidad actual como compareQuantity ` +
        `y reason "correction". Responde SOLO con {"ok":true} si la actualización se completó, o {"ok":false,"error":"motivo"} si falló.`
      );
      setPushing({ sku: p.sku, estado: "ok" });
    } catch (e) {
      setPushing({ sku: p.sku, estado: "error", msg: e.message });
    }
  };

  /* -------------------- Cálculos -------------------- */

  const enPeriodo = (iso) => (periodo === "año" ? true : trimestreDe(iso) === Number(periodo));

  const emitidas = sales.filter((s) => s.estado !== "Borrador");
  const ventasB2B = emitidas.filter((s) => s.tipo === "bienes" && enPeriodo(s.date));
  const ventasServ = emitidas.filter((s) => s.tipo === "servicios" && enPeriodo(s.date));
  const ventasOnline = orders.filter((o) => enPeriodo(o.date));
  const comprasPeriodo = purchases.filter((p) => enPeriodo(p.date));

  const kpi = useMemo(() => {
    const baseOnline = ventasOnline.reduce((s, o) => s + o.base, 0);
    const ivaOnline = ventasOnline.reduce((s, o) => s + o.iva, 0);
    const baseB2B = ventasB2B.reduce((s, i) => s + i.base, 0);
    const ivaB2B = ventasB2B.reduce((s, i) => s + i.iva, 0);
    const baseServ = ventasServ.reduce((s, i) => s + i.base, 0);
    const ivaServ = ventasServ.reduce((s, i) => s + i.iva, 0);
    const irpfRet = ventasServ.reduce((s, i) => s + i.irpf, 0);
    const ivaSop = comprasPeriodo.reduce((s, p) => s + (p.base * p.ivaRate) / 100, 0);
    const stockCoste = products.reduce((s, p) => s + p.stock * p.cost, 0);
    const stockPvp = products.reduce((s, p) => s + p.stock * p.neto, 0);
    const pendiente = sales.filter((s) => s.estado === "Pendiente").reduce((s, i) => s + i.total, 0);
    return {
      baseOnline, ivaOnline, baseB2B, ivaB2B, baseServ, ivaServ, irpfRet,
      ventasBase: baseOnline + baseB2B + baseServ,
      ivaRep: ivaOnline + ivaB2B + ivaServ,
      ivaSop, stockCoste, stockPvp, pendiente,
      resultado: ivaOnline + ivaB2B + ivaServ - ivaSop,
      ticketMedio: ventasOnline.length ? ventasOnline.reduce((s, o) => s + o.total, 0) / ventasOnline.length : 0,
    };
  }, [ventasOnline, ventasB2B, ventasServ, comprasPeriodo, products, sales]);

  const series = useMemo(() => {
    const on = Array(12).fill(0), b2 = Array(12).fill(0), sv = Array(12).fill(0), co = Array(12).fill(0);
    orders.forEach((o) => { on[Number(o.date.slice(5, 7)) - 1] += o.base; });
    emitidas.forEach((s) => {
      const m = Number(s.date.slice(5, 7)) - 1;
      if (s.tipo === "servicios") sv[m] += s.base; else b2[m] += s.base;
    });
    purchases.forEach((p) => { co[Number(p.date.slice(5, 7)) - 1] += p.base; });
    return { on, b2, sv, co };
  }, [orders, sales, purchases]);

  /* Modelo 130 — pago fraccionado del IRPF, estimación directa.
     Es acumulativo desde el 1 de enero, no trimestre a trimestre: cada
     declaración recalcula el año entero y descuenta lo ya pagado y lo ya
     retenido por los clientes. Por eso una retención del 15% no es un coste,
     es un adelanto que aquí se recupera. */
  const modelo130 = useMemo(() => {
    let pagadoAcum = 0;
    return [1, 2, 3, 4].map((t) => {
      const hasta = (iso) => trimestreDe(iso) <= t;
      const ingresos =
        orders.filter((o) => hasta(o.date)).reduce((s, o) => s + o.base, 0) +
        emitidas.filter((s) => hasta(s.date)).reduce((s, i) => s + i.base, 0);
      const gastos = purchases.filter((p) => hasta(p.date)).reduce((s, p) => s + p.base, 0);
      const rendimiento = ingresos - gastos;
      const cuota = Math.max(0, rendimiento * 0.2);
      const retenciones = emitidas.filter((s) => hasta(s.date)).reduce((s, i) => s + i.irpf, 0);
      const resultado = cuota - retenciones - pagadoAcum;
      const aIngresar = Math.max(0, resultado);
      pagadoAcum += aIngresar;
      return { t, ingresos, gastos, rendimiento, cuota, retenciones, anteriores: pagadoAcum - aIngresar, resultado, aIngresar };
    });
  }, [orders, sales, purchases]);

  const bajoStock = products.filter((p) => p.stock <= p.min);
  const agotados = products.filter((p) => p.stock === 0);

  /* -------------------- Acciones -------------------- */

  const emitirFactura = (estado) => {
    if (!draftItems.length) return;
    // El régimen se congela en el momento de emitir. Si mañana cambias la
    // ficha del cliente, la factura ya emitida no puede moverse.
    const nueva = {
      ...draftInvoice,
      num: siguienteNumero(sales, draft.serie, EJERCICIO),
      clientId: draft.clientId,
      items: draftItems.map((l) => ({ ...l })),
      estado,
      canal: draft.serie === "talleres" ? "Talleres" : draft.serie === "streaming" ? "Streaming" : "B2B",
    };
    setSales((prev) => [nueva, ...prev]);

    if (estado !== "Borrador" && draft.tipo === "bienes") {
      setProducts((prev) =>
        prev.map((p) => {
          const l = draftItems.find((x) => x.sku === p.sku);
          return l ? { ...p, stock: Math.max(0, p.stock - l.qty) } : p;
        })
      );
    }

    setDraft(
      draft.tipo === "servicios"
        ? { ...draft, itemsServ: [] }
        : { ...draft, items: [] }
    );
    setFacturaTab("emitidas");
  };

  // Rectificativa por anulación: mismas líneas en negativo, serie propia y
  // referencia obligatoria a la factura original.
  const rectificar = (orig, motivo) => {
    const items = orig.items.map((l) => ({ ...l, qty: -Math.abs(l.qty) }));
    const reg = {
      ivaRate: orig.ivaRate, ivaClave: orig.ivaClave, ivaEtiqueta: orig.ivaEtiqueta,
      ivaNota: orig.ivaNota, irpfRate: orig.irpfRate, irpfNota: orig.irpfNota,
      intra: orig.intra, clave349: orig.clave349,
    };
    const nueva = {
      ...reg,
      num: siguienteNumero(sales, "rectificativa", EJERCICIO),
      clientId: orig.clientId,
      date: hoy,
      tipo: orig.tipo,
      items,
      estado: "Pagada",
      canal: orig.canal,
      rectifica: orig.num,
      motivo: motivo || "Anulación de la factura original",
      ...calcTotales(items, reg),
    };
    setSales((prev) => [nueva, ...prev.map((s) => (s.num === orig.num ? { ...s, rectificada: nueva.num } : s))]);
    if (orig.tipo === "bienes") {
      setProducts((prev) =>
        prev.map((p) => {
          const l = orig.items.find((x) => x.sku === p.sku);
          return l ? { ...p, stock: p.stock + Math.abs(l.qty) } : p;
        })
      );
    }
    setModal(null);
    setFacturaTab("emitidas");
  };

  const marcarCobrada = (num) =>
    setSales((prev) => prev.map((s) => (s.num === num ? { ...s, estado: "Pagada" } : s)));

  const imprimir = () => { try { window.print(); } catch (e) { /* sin impresora */ } };

  const NAV = [
    { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
    { id: "shopify", label: "Canal Shopify", icon: Store, badge: diffs ? diffs.cambios.length + diffs.nuevosPedidos.length : 0 },
    { id: "facturacion", label: "Facturación", icon: Receipt, badge: sales.filter((s) => s.estado === "Pendiente").length },
    { id: "inventario", label: "Inventario", icon: Boxes, badge: bajoStock.length, alert: true },
    { id: "contactos", label: "Contactos", icon: Users },
    { id: "contabilidad", label: "Contabilidad", icon: Calculator },
  ];

  /* -------------------- Vista de impresión -------------------- */

  if (preview) {
    const c = clients.find((x) => x.id === preview.clientId) || draftClient;
    return (
      <div className="min-h-screen bg-slate-800 p-4 sm:p-8">
        <style>{`@media print { .konex-noprint { display: none !important; } }`}</style>
        <div className="konex-noprint mx-auto mb-4 flex max-w-3xl flex-wrap items-center justify-between gap-3">
          <Btn variant="ghost" onClick={() => setPreview(null)}><X size={15} /> Volver al ERP</Btn>
          <div className="flex gap-2">
            <Btn variant="subtle" onClick={imprimir}><Download size={15} /> Guardar PDF</Btn>
            <Btn onClick={imprimir}><Printer size={15} /> Imprimir factura</Btn>
          </div>
        </div>
        <div className="mx-auto max-w-3xl overflow-hidden rounded-lg shadow-2xl">
          <InvoicePaper inv={preview} client={c} emisor={emisor} />
        </div>
      </div>
    );
  }

  /* -------------------- Render -------------------- */

  return (
    <div className="flex min-h-screen bg-slate-950 text-slate-200">
      {sidebarOpen && <div className="fixed inset-0 z-30 bg-slate-950 bg-opacity-70 lg:hidden" onClick={() => setSidebarOpen(false)} />}

      <aside className={`fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-slate-800 bg-slate-900 transition-transform lg:static lg:translate-x-0 ${sidebarOpen ? "translate-x-0" : "-translate-x-full"}`}>
        <div className="flex items-start justify-between border-b border-slate-800 px-5 py-5">
          <KonexLogo size="md" />
          <button className="text-slate-500 lg:hidden" onClick={() => setSidebarOpen(false)} aria-label="Cerrar menú">
            <X size={18} />
          </button>
        </div>

        <nav className="flex-1 space-y-1 p-3">
          {NAV.map(({ id, label, icon: Icon, badge, alert }) => (
            <button
              key={id}
              onClick={() => { setModule(id); setSidebarOpen(false); }}
              className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                module === id ? "bg-slate-800 text-white" : "text-slate-400 hover:bg-slate-800 hover:text-slate-100"
              }`}
            >
              <Icon size={17} className={module === id ? "text-cyan-400" : ""} />
              {label}
              {badge > 0 && (
                <span className={`ml-auto rounded-full px-1.5 py-0.5 font-mono text-xs ${alert ? "bg-amber-950 text-amber-300" : "bg-slate-700 text-slate-300"}`}>
                  {badge}
                </span>
              )}
            </button>
          ))}
        </nav>

        <div className="space-y-2 border-t border-slate-800 p-3">
          <button
            onClick={() => setModule("shopify")}
            className="flex w-full items-center gap-2 rounded-lg border border-slate-800 bg-slate-950 p-3 text-left hover:border-slate-700"
          >
            <span className={`h-2 w-2 shrink-0 rounded-full ${sync.estado === "ok" ? "bg-emerald-400" : sync.estado === "error" ? "bg-rose-400" : "bg-slate-600"}`} />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-xs font-medium text-slate-200">{SHOP.domain}</span>
              <span className="block text-xs text-slate-500">
                {sync.estado === "ok" ? "Sincronizado" : sync.estado === "cargando" ? "Sincronizando…" : sync.estado === "error" ? "Sin conexión" : "Instantánea local"}
              </span>
            </span>
          </button>
          <div className="rounded-lg border border-slate-800 bg-slate-950 p-3">
            <p className="text-xs text-slate-500">Resultado IVA {periodo === "año" ? "acumulado" : `T${periodo}`}</p>
            <p className={`mt-0.5 font-mono text-lg font-semibold tabular-nums ${kpi.resultado >= 0 ? "text-white" : "text-emerald-400"}`}>
              {eur(kpi.resultado)}
            </p>
            <p className="mt-0.5 text-xs text-slate-500">{kpi.resultado >= 0 ? "a ingresar (mod. 303)" : "a compensar"}</p>
          </div>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex items-center gap-3 border-b border-slate-800 bg-slate-950 px-4 py-3 sm:px-6">
          <button className="text-slate-400 lg:hidden" onClick={() => setSidebarOpen(true)} aria-label="Abrir menú">
            <Menu size={20} />
          </button>
          <div className="relative hidden max-w-xs flex-1 sm:block">
            <Search size={15} className="pointer-events-none absolute left-3 top-2.5 text-slate-500" />
            <input value={busqueda} onChange={(e) => setBusqueda(e.target.value)} placeholder="Buscar SKU, pedido o cliente…" className={inputCls + " pl-9"} />
          </div>
          <div className="ml-auto flex items-center gap-2">
            <div className="hidden items-center gap-1 rounded-lg border border-slate-800 bg-slate-900 p-1 sm:flex">
              {["año", "1", "2", "3", "4"].map((p) => (
                <button key={p} onClick={() => setPeriodo(p)}
                  className={`rounded px-2.5 py-1 text-xs font-medium ${periodo === p ? "bg-slate-700 text-white" : "text-slate-400 hover:text-slate-200"}`}>
                  {p === "año" ? "2026" : `T${p}`}
                </button>
              ))}
            </div>
            <Btn onClick={() => { setModule("facturacion"); setFacturaTab("nueva"); }}>
              <Plus size={15} /> <span className="hidden sm:inline">Nueva factura</span>
            </Btn>
          </div>
        </header>

        <main className="flex-1 overflow-y-auto p-4 sm:p-6">
          {/* ==================== DASHBOARD ==================== */}
          {module === "dashboard" && (
            <div className="space-y-5">
              <div>
                <h1 className="text-xl font-semibold tracking-tight text-white">Resumen general</h1>
                <p className="text-sm text-slate-400">
                  {periodo === "año" ? "Ejercicio 2026" : `Trimestre ${periodo} de 2026`} · {ventasOnline.length} pedidos online · {ventasB2B.length} facturas mayoristas · {ventasServ.length} de formación
                </p>
              </div>

              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
                {[
                  { label: "Ventas totales", value: kpi.ventasBase, sub: `${eur(kpi.baseOnline)} online · ${eur(kpi.baseB2B)} B2B · ${eur(kpi.baseServ)} formación`, icon: TrendingUp, tono: "text-cyan-400" },
                  { label: "IVA repercutido", value: kpi.ivaRep, sub: "devengado en ventas", icon: ArrowUpRight, tono: "text-cyan-400" },
                  { label: "IVA soportado", value: kpi.ivaSop, sub: "deducible en compras", icon: ArrowDownRight, tono: "text-slate-400" },
                  { label: "IRPF retenido", value: kpi.irpfRet, sub: "a recuperar en el modelo 130", icon: Percent, tono: "text-amber-400" },
                  { label: "Valor del inventario", value: kpi.stockCoste, sub: `${eur(kpi.stockPvp)} a precio de venta`, icon: Package, tono: "text-emerald-400" },
                ].map((k) => (
                  <Card key={k.label} className="p-4">
                    <div className="flex items-start justify-between">
                      <span className="text-xs font-medium uppercase tracking-wide text-slate-400">{k.label}</span>
                      <k.icon size={16} className={k.tono} />
                    </div>
                    <p className="mt-3 font-mono text-2xl font-semibold tabular-nums text-white">{eur(k.value)}</p>
                    <p className="mt-1 text-xs text-slate-500">{k.sub}</p>
                  </Card>
                ))}
              </div>

              <div className="grid gap-4 lg:grid-cols-3">
                <Card className="p-5 lg:col-span-2">
                  <div className="mb-4 flex items-center justify-between">
                    <div>
                      <h2 className="text-sm font-semibold text-white">Ingresos por mes</h2>
                      <p className="text-xs text-slate-500">Base imponible por canal frente a compras · 2026</p>
                    </div>
                    <span className="rounded-full border border-slate-800 px-2.5 py-1 font-mono text-xs text-slate-400">EUR</span>
                  </div>
                  <RevenueChart online={series.on} b2b={series.b2} serv={series.sv} compras={series.co} />
                  <p className="mt-3 border-t border-slate-800 pt-3 text-xs text-slate-500">
                    El canal online solo muestra los pedidos sincronizados (últimos 25). Sincroniza más histórico desde Canal Shopify para completar la curva.
                  </p>
                </Card>

                <div className="space-y-4">
                  <Card className="p-5">
                    <h2 className="mb-3 text-sm font-semibold text-white">Accesos rápidos</h2>
                    <div className="space-y-2">
                      <Btn className="w-full justify-start" onClick={() => { setModule("facturacion"); setFacturaTab("nueva"); }}>
                        <FileText size={15} /> Nueva factura
                      </Btn>
                      <Btn variant="shop" className="w-full justify-start" onClick={() => { setModule("shopify"); sincronizar(); }}>
                        <RefreshCw size={15} /> Sincronizar Shopify
                      </Btn>
                      <Btn variant="ghost" className="w-full justify-start" onClick={() => setModal("producto")}>
                        <Package size={15} /> Nuevo producto
                      </Btn>
                      <Btn variant="ghost" className="w-full justify-start" onClick={() => setModal("cliente")}>
                        <Users size={15} /> Nuevo cliente
                      </Btn>
                    </div>
                    <div className="mt-4 grid grid-cols-2 gap-3 border-t border-slate-800 pt-3">
                      <div>
                        <p className="text-xs text-slate-500">Ticket medio online</p>
                        <p className="font-mono text-base font-semibold tabular-nums text-white">{eur(kpi.ticketMedio)}</p>
                      </div>
                      <div>
                        <p className="text-xs text-slate-500">Cobros pendientes</p>
                        <p className="font-mono text-base font-semibold tabular-nums text-amber-400">{eur(kpi.pendiente)}</p>
                      </div>
                    </div>
                  </Card>

                  <Card className="p-5">
                    <div className="mb-3 flex items-center gap-2">
                      <AlertTriangle size={15} className="text-amber-400" />
                      <h2 className="text-sm font-semibold text-white">Reponer con urgencia</h2>
                    </div>
                    <p className="mb-3 text-xs text-slate-500">{agotados.length} referencias a cero y publicadas en la tienda.</p>
                    <ul className="space-y-2">
                      {bajoStock.slice(0, 5).map((p) => (
                        <li key={p.sku} className="flex items-center justify-between gap-2 text-xs">
                          <span className="truncate text-slate-300">{p.name}</span>
                          <span className="shrink-0 rounded bg-amber-950 px-1.5 py-0.5 font-mono tabular-nums text-amber-300">{p.stock}/{p.min}</span>
                        </li>
                      ))}
                    </ul>
                    <button onClick={() => setModule("inventario")} className="mt-3 text-xs font-medium text-cyan-400 hover:text-cyan-300">
                      Ver inventario completo →
                    </button>
                  </Card>
                </div>
              </div>

              <Card>
                <div className="flex items-center justify-between border-b border-slate-800 px-5 py-3.5">
                  <h2 className="text-sm font-semibold text-white">Últimos pedidos de la tienda</h2>
                  <button onClick={() => setModule("shopify")} className="text-xs font-medium text-cyan-400 hover:text-cyan-300">Ver canal →</button>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <tbody className="divide-y divide-slate-800">
                      {orders.slice(0, 6).map((o) => (
                        <tr key={o.name} className="hover:bg-slate-800">
                          <td className="px-5 py-3 font-mono text-xs text-slate-400">{o.name}</td>
                          <td className="px-3 py-3 text-slate-200">{o.customer}</td>
                          <td className="hidden px-3 py-3 text-xs text-slate-500 sm:table-cell">{fecha(o.date)}</td>
                          <td className="px-3 py-3"><Badge estado={o.fulfillment} /></td>
                          <td className="px-5 py-3 text-right font-mono tabular-nums text-white">{eur(o.total)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Card>
            </div>
          )}

          {/* ==================== CANAL SHOPIFY ==================== */}
          {module === "shopify" && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h1 className="text-xl font-semibold tracking-tight text-white">Canal Shopify</h1>
                  <p className="text-sm text-slate-400">Catálogo, pedidos y stock conectados con la tienda</p>
                </div>
                <Btn variant="shop" onClick={sincronizar} disabled={sync.estado === "cargando"}>
                  <RefreshCw size={15} className={sync.estado === "cargando" ? "animate-spin" : ""} />
                  {sync.estado === "cargando" ? sync.paso || "Sincronizando…" : "Sincronizar ahora"}
                </Btn>
              </div>

              <Card className="p-5">
                <div className="flex flex-wrap items-start gap-4">
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-emerald-950 text-emerald-400">
                    <Store size={18} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-white">{SHOP.name}</span>
                      <span className="font-mono text-xs text-slate-500">{SHOP.domain}</span>
                      <span className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs ${
                        sync.estado === "error" ? "border-rose-800 bg-rose-950 text-rose-300" : "border-emerald-800 bg-emerald-950 text-emerald-300"
                      }`}>
                        <Link2 size={10} /> {sync.estado === "error" ? "Error de conexión" : "Conectado por MCP"}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-slate-500">
                      Plan {SHOP.plan} · {SHOP.currency} · {SHOP.timezone} · {SHOP.country} · {SHOP.email}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-500">
                      Última lectura: {new Date(sync.ts).toLocaleString("es-ES")}
                      {sync.estado === "snapshot" && " (instantánea incluida en la app)"}
                    </p>
                    {sync.estado === "error" && (
                      <p className="mt-2 rounded-lg border border-rose-900 bg-rose-950 px-3 py-2 text-xs text-rose-200">
                        {sync.msg}. Revisa que el conector de Shopify siga autorizado y vuelve a intentarlo.
                      </p>
                    )}
                  </div>
                  <div className="grid grid-cols-3 gap-4 text-right">
                    <div><p className="text-xs text-slate-500">Referencias</p><p className="font-mono text-lg tabular-nums text-white">{products.length}</p></div>
                    <div><p className="text-xs text-slate-500">Pedidos</p><p className="font-mono text-lg tabular-nums text-white">{orders.length}</p></div>
                    <div><p className="text-xs text-slate-500">Sin stock</p><p className="font-mono text-lg tabular-nums text-amber-400">{agotados.length}</p></div>
                  </div>
                </div>
              </Card>

              {diffs && (diffs.cambios.length > 0 || diffs.nuevosPedidos.length > 0 || diffs.nuevos.length > 0) && (
                <Card>
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 px-5 py-3.5">
                    <div>
                      <h2 className="text-sm font-semibold text-white">Diferencias detectadas</h2>
                      <p className="text-xs text-slate-500">
                        {diffs.cambios.length} referencias con stock o precio distinto · {diffs.nuevosPedidos.length} pedidos nuevos · {diffs.nuevos.length} SKU no dados de alta
                      </p>
                    </div>
                    <Btn variant="shop" onClick={aplicarCambios}><Check size={15} /> Traer todo al ERP</Btn>
                  </div>
                  {diffs.cambios.length > 0 && (
                    <div className="overflow-x-auto">
                      <table className="w-full text-sm">
                        <thead>
                          <tr className="border-b border-slate-800 text-left text-xs uppercase tracking-wide text-slate-500">
                            <th className="px-5 py-3 font-medium">SKU</th>
                            <th className="px-3 py-3 font-medium">Producto</th>
                            <th className="px-3 py-3 text-right font-medium">Stock ERP</th>
                            <th className="px-3 py-3 text-right font-medium">Stock tienda</th>
                            <th className="px-3 py-3 text-right font-medium">PVP tienda</th>
                            <th className="px-5 py-3 text-right font-medium">Enviar a Shopify</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-800">
                          {diffs.cambios.map((c) => (
                            <tr key={c.sku} className="hover:bg-slate-800">
                              <td className="px-5 py-3 font-mono text-xs text-slate-400">{c.sku}</td>
                              <td className="px-3 py-3 text-slate-200">{c.name}</td>
                              <td className="px-3 py-3 text-right font-mono tabular-nums text-slate-300">{c.erpStock}</td>
                              <td className="px-3 py-3 text-right font-mono tabular-nums text-cyan-300">{c.shopStock}</td>
                              <td className="px-3 py-3 text-right font-mono tabular-nums text-slate-300">{eur(c.shopPvp)}</td>
                              <td className="px-5 py-3 text-right">
                                <Btn variant="ghost" onClick={() => setModal({ tipo: "push", sku: c.sku })}>
                                  <Upload size={13} /> Subir {c.erpStock}
                                </Btn>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                  {diffs.nuevos.length > 0 && (
                    <div className="border-t border-slate-800 px-5 py-3 text-xs text-slate-400">
                      SKU en la tienda que no existen en el ERP: <span className="font-mono text-slate-300">{diffs.nuevos.join(" · ")}</span>
                    </div>
                  )}
                </Card>
              )}

              {diffs && diffs.cambios.length === 0 && diffs.nuevosPedidos.length === 0 && (
                <div className="flex items-center gap-3 rounded-xl border border-emerald-900 bg-emerald-950 px-4 py-3 text-sm text-emerald-200">
                  <Check size={16} /> El ERP y la tienda coinciden. No hay nada que conciliar.
                </div>
              )}

              <Card>
                <div className="flex items-center justify-between border-b border-slate-800 px-5 py-3.5">
                  <div>
                    <h2 className="text-sm font-semibold text-white">Pedidos de la tienda</h2>
                    <p className="text-xs text-slate-500">Venta a consumidor final: los importes incluyen IVA, la base se desglosa aquí</p>
                  </div>
                  <span className="font-mono text-xs text-slate-500">{orders.length} pedidos</span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-slate-800 text-left text-xs uppercase tracking-wide text-slate-500">
                        <th className="px-5 py-3 font-medium">Pedido</th>
                        <th className="px-3 py-3 font-medium">Cliente</th>
                        <th className="hidden px-3 py-3 font-medium md:table-cell">Fecha</th>
                        <th className="hidden px-3 py-3 text-right font-medium sm:table-cell">Líneas</th>
                        <th className="px-3 py-3 font-medium">Envío</th>
                        <th className="px-3 py-3 text-right font-medium">Base</th>
                        <th className="px-3 py-3 text-right font-medium">IVA</th>
                        <th className="px-5 py-3 text-right font-medium">Total</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800">
                      {orders
                        .filter((o) => {
                          const q = busqueda.toLowerCase();
                          return !q || o.name.toLowerCase().includes(q) || o.customer.toLowerCase().includes(q);
                        })
                        .map((o) => (
                          <tr key={o.name} className="hover:bg-slate-800">
                            <td className="px-5 py-3 font-mono text-xs text-slate-300">{o.name}</td>
                            <td className="px-3 py-3 text-slate-100">{o.customer}</td>
                            <td className="hidden px-3 py-3 text-xs text-slate-400 md:table-cell">{fecha(o.date)}</td>
                            <td className="hidden px-3 py-3 text-right font-mono text-xs tabular-nums text-slate-500 sm:table-cell">{o.items}</td>
                            <td className="px-3 py-3"><Badge estado={o.fulfillment} /></td>
                            <td className="px-3 py-3 text-right font-mono tabular-nums text-slate-300">{eur(o.base)}</td>
                            <td className="px-3 py-3 text-right font-mono tabular-nums text-slate-400">{eur(o.iva)}</td>
                            <td className="px-5 py-3 text-right font-mono font-medium tabular-nums text-white">{eur(o.total)}</td>
                          </tr>
                        ))}
                    </tbody>
                    <tfoot>
                      <tr className="border-t border-slate-700 bg-slate-950">
                        <td colSpan={5} className="px-5 py-3 text-xs font-semibold uppercase tracking-wide text-slate-400">Total sincronizado</td>
                        <td className="px-3 py-3 text-right font-mono font-semibold tabular-nums text-white">{eur(orders.reduce((s, o) => s + o.base, 0))}</td>
                        <td className="px-3 py-3 text-right font-mono font-semibold tabular-nums text-cyan-300">{eur(orders.reduce((s, o) => s + o.iva, 0))}</td>
                        <td className="px-5 py-3 text-right font-mono font-semibold tabular-nums text-white">{eur(orders.reduce((s, o) => s + o.total, 0))}</td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              </Card>

              <Card className="p-5">
                <div className="flex items-start gap-3">
                  <ShoppingCart size={16} className="mt-0.5 shrink-0 text-slate-500" />
                  <p className="text-xs leading-relaxed text-slate-400">
                    La sincronización lee la tienda a través del conector MCP de Shopify. La lectura de catálogo y pedidos es automática;
                    la escritura de stock hacia la tienda siempre pide confirmación, porque sobrescribe la cantidad disponible en el almacén.
                    Shopify no expone el coste unitario en esta conexión, así que los costes del inventario son estimaciones y hay que revisarlos
                    antes de fiarse del margen.
                  </p>
                </div>
              </Card>
            </div>
          )}

          {/* ==================== FACTURACIÓN ==================== */}
          {module === "facturacion" && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h1 className="text-xl font-semibold tracking-tight text-white">Facturación</h1>
                  <p className="text-sm text-slate-400">Series T de talleres, S de streaming y B de mercancía · retención de IRPF y FACe</p>
                </div>
                <div className="flex gap-1 rounded-lg border border-slate-800 bg-slate-900 p-1">
                  {[{ id: "emitidas", label: "Emitidas" }, { id: "recibidas", label: "Recibidas" }, { id: "nueva", label: "Nueva factura" }].map((t) => (
                    <button key={t.id} onClick={() => setFacturaTab(t.id)}
                      className={`rounded px-3 py-1.5 text-sm font-medium ${facturaTab === t.id ? "bg-slate-700 text-white" : "text-slate-400 hover:text-slate-200"}`}>
                      {t.label}
                    </button>
                  ))}
                </div>
              </div>

              {facturaTab === "emitidas" && (
                <Card>
                  <div className="flex flex-wrap items-center gap-2 border-b border-slate-800 px-5 py-3">
                    {[
                      { id: "todas", label: "Todas" },
                      { id: "talleres", label: "Talleres · T" },
                      { id: "streaming", label: "Streaming · S" },
                      { id: "bienes", label: "Mercancía · B" },
                      { id: "retencion", label: "Con retención IRPF" },
                    ].map((f) => (
                      <button key={f.id} onClick={() => setFiltroTipo(f.id)}
                        className={`rounded-full border px-3 py-1 text-xs font-medium ${
                          filtroTipo === f.id ? "border-cyan-700 bg-cyan-950 text-cyan-200" : "border-slate-800 text-slate-400 hover:text-slate-200"
                        }`}>
                        {f.label}
                      </button>
                    ))}
                    <span className="ml-auto font-mono text-xs text-slate-500">
                      IRPF retenido en el ejercicio: <span className="text-amber-300">{eur(emitidas.reduce((s, i) => s + i.irpf, 0))}</span>
                    </span>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b border-slate-800 text-left text-xs uppercase tracking-wide text-slate-500">
                          <th className="px-5 py-3 font-medium">Nº factura</th>
                          <th className="px-3 py-3 font-medium">Cliente</th>
                          <th className="hidden px-3 py-3 font-medium md:table-cell">Fecha</th>
                          <th className="hidden px-3 py-3 font-medium lg:table-cell">Régimen</th>
                          <th className="px-3 py-3 font-medium">Estado</th>
                          <th className="px-3 py-3 text-right font-medium">Base</th>
                          <th className="hidden px-3 py-3 text-right font-medium sm:table-cell">IVA</th>
                          <th className="hidden px-3 py-3 text-right font-medium sm:table-cell">IRPF</th>
                          <th className="px-3 py-3 text-right font-medium">Total</th>
                          <th className="px-5 py-3"></th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800">
                        {sales
                          .filter((s) => {
                            if (filtroTipo === "retencion") return s.irpfRate > 0;
                            if (filtroTipo !== "todas") return (s.serie || serieDe(s.num)) === filtroTipo;
                            return true;
                          })
                          .filter((s) => {
                            const c = clients.find((x) => x.id === s.clientId);
                            const q = busqueda.toLowerCase();
                            return !q || s.num.toLowerCase().includes(q) || (c && c.name.toLowerCase().includes(q));
                          })
                          .map((s) => {
                            const c = clients.find((x) => x.id === s.clientId);
                            const serv = s.tipo === "servicios";
                            return (
                              <tr key={s.num} className={`hover:bg-slate-800 ${s.rectificada ? "opacity-50" : ""}`}>
                                <td className="px-5 py-3">
                                  <span className="flex items-center gap-1.5">
                                    {(s.serie || serieDe(s.num)) === "streaming"
                                      ? <Send size={13} className="shrink-0 text-violet-400" />
                                      : serv
                                      ? <GraduationCap size={13} className="shrink-0 text-emerald-400" />
                                      : <Package size={13} className="shrink-0 text-cyan-500" />}
                                    <span className="font-mono text-xs text-slate-300">{s.num}</span>
                                  </span>
                                  {s.rectifica && <span className="mt-0.5 block font-mono text-xs text-rose-400">rectifica {s.rectifica}</span>}
                                  {s.rectificada && <span className="mt-0.5 block font-mono text-xs text-slate-500">anulada por {s.rectificada}</span>}
                                </td>
                                <td className="px-3 py-3">
                                  <span className="text-slate-100">{c && c.name}</span>
                                  {c && c.admin && (
                                    <span className={`ml-2 rounded px-1.5 py-0.5 text-xs ${
                                      c.dir3 && c.dir3.contable && c.dir3.gestor && c.dir3.tramitadora
                                        ? "bg-slate-800 text-slate-400" : "bg-rose-950 text-rose-300"
                                    }`}>
                                      {c.dir3 && c.dir3.contable && c.dir3.gestor && c.dir3.tramitadora ? "FACe" : "sin DIR3"}
                                    </span>
                                  )}
                                </td>
                                <td className="hidden px-3 py-3 text-xs text-slate-400 md:table-cell">{fecha(s.date)}</td>
                                <td className="hidden px-3 py-3 lg:table-cell">
                                  <span className={`rounded px-1.5 py-0.5 text-xs ${
                                    s.intra ? "bg-violet-950 text-violet-300"
                                      : s.ivaRate === 0 ? "bg-slate-800 text-slate-400"
                                      : "bg-slate-800 text-slate-400"
                                  }`}>
                                    {s.ivaEtiqueta}
                                  </span>
                                  {s.irpfRate > 0 && (
                                    <span className="ml-1 rounded bg-amber-950 px-1.5 py-0.5 text-xs text-amber-300">−{s.irpfRate}%</span>
                                  )}
                                </td>
                                <td className="px-3 py-3"><Badge estado={s.estado} /></td>
                                <td className="px-3 py-3 text-right font-mono tabular-nums text-slate-300">{eur(s.base)}</td>
                                <td className="hidden px-3 py-3 text-right font-mono tabular-nums text-slate-400 sm:table-cell">{eur(s.iva)}</td>
                                <td className="hidden px-3 py-3 text-right font-mono tabular-nums sm:table-cell">
                                  {s.irpf ? <span className="text-amber-400">−{eur(s.irpf)}</span> : <span className="text-slate-600">—</span>}
                                </td>
                                <td className="px-3 py-3 text-right font-mono font-medium tabular-nums text-white">{eur(s.total)}</td>
                                <td className="px-5 py-3">
                                  <div className="flex items-center justify-end gap-1">
                                    {s.estado === "Pendiente" && (
                                      <button onClick={() => marcarCobrada(s.num)} title="Marcar como cobrada"
                                        className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-700 hover:text-emerald-300">
                                        <Check size={15} />
                                      </button>
                                    )}
                                    {!s.rectifica && !s.rectificada && (
                                      <button onClick={() => setModal({ tipo: "rectificar", num: s.num })} title="Emitir rectificativa"
                                        className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-700 hover:text-rose-300">
                                        <Undo2 size={15} />
                                      </button>
                                    )}
                                    <button onClick={() => setPreview(s)} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-700 hover:text-white" aria-label={`Ver factura ${s.num}`}>
                                      <Eye size={15} />
                                    </button>
                                  </div>
                                </td>
                              </tr>
                            );
                          })}
                      </tbody>
                    </table>
                  </div>
                </Card>
              )}

              {facturaTab === "recibidas" && (
                <Card>
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b border-slate-800 text-left text-xs uppercase tracking-wide text-slate-500">
                          <th className="px-5 py-3 font-medium">Referencia</th>
                          <th className="px-3 py-3 font-medium">Proveedor</th>
                          <th className="hidden px-3 py-3 font-medium lg:table-cell">Concepto</th>
                          <th className="hidden px-3 py-3 font-medium md:table-cell">Fecha</th>
                          <th className="px-3 py-3 font-medium">Estado</th>
                          <th className="px-3 py-3 text-right font-medium">Base</th>
                          <th className="px-3 py-3 text-right font-medium">IVA sop.</th>
                          <th className="px-5 py-3 text-right font-medium">Total</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800">
                        {purchases.map((p) => {
                          const iva = (p.base * p.ivaRate) / 100;
                          return (
                            <tr key={p.id} className="hover:bg-slate-800">
                              <td className="px-5 py-3 font-mono text-xs text-slate-300">{p.id}</td>
                              <td className="px-3 py-3">
                                <span className="text-slate-100">{p.prov}</span>
                                <span className="ml-2 font-mono text-xs text-slate-500">{p.vat}</span>
                              </td>
                              <td className="hidden max-w-xs truncate px-3 py-3 text-xs text-slate-400 lg:table-cell">{p.concepto}</td>
                              <td className="hidden px-3 py-3 text-xs text-slate-400 md:table-cell">{fecha(p.date)}</td>
                              <td className="px-3 py-3"><Badge estado={p.estado} /></td>
                              <td className="px-3 py-3 text-right font-mono tabular-nums text-slate-300">{eur(p.base)}</td>
                              <td className="px-3 py-3 text-right font-mono tabular-nums text-slate-400">
                                {p.ivaRate === 0 ? <span className="text-xs text-violet-400">intracom.</span> : eur(iva)}
                              </td>
                              <td className="px-5 py-3 text-right font-mono font-medium tabular-nums text-white">{eur(p.base + iva)}</td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </Card>
              )}

              {facturaTab === "nueva" && (
                <div className="grid gap-4 xl:grid-cols-2">
                  <Card className="p-5">
                    <h2 className="mb-3 text-sm font-semibold text-white">Serie</h2>
                    <div className="mb-4 grid gap-2 sm:grid-cols-3">
                      {[
                        { id: "talleres", label: "Talleres", sub: "Serie T · profesional", icon: GraduationCap },
                        { id: "streaming", label: "Streaming", sub: "Serie S · profesional", icon: Send },
                        { id: "bienes", label: "Mercancía", sub: "Serie B · empresarial", icon: Package },
                      ].map((t) => (
                        <button key={t.id} onClick={() => setDraft({ ...draft, serie: t.id, tipo: SERIES[t.id].tipo })}
                          className={`rounded-lg border p-3 text-left transition-colors ${
                            draft.serie === t.id ? "border-cyan-600 bg-cyan-950" : "border-slate-800 bg-slate-950 hover:border-slate-700"
                          }`}>
                          <span className="flex items-center gap-2 text-sm font-medium text-white">
                            <t.icon size={15} className={draft.serie === t.id ? "text-cyan-300" : "text-slate-500"} /> {t.label}
                          </span>
                          <span className="mt-1 block text-xs text-slate-400">{t.sub}</span>
                        </button>
                      ))}
                    </div>

                    <div className="grid gap-4 sm:grid-cols-2">
                      <Field label="Cliente">
                        <select className={inputCls} value={draft.clientId} onChange={(e) => setDraft({ ...draft, clientId: e.target.value })}>
                          {clients.map((c) => <option key={c.id} value={c.id}>{c.name} ({c.country})</option>)}
                        </select>
                      </Field>
                      <Field label="Fecha de emisión" hint={`Vence el ${fecha(sumaDias(draft.date, emisor.vencimiento))}`}>
                        <input type="date" className={inputCls} value={draft.date} onChange={(e) => setDraft({ ...draft, date: e.target.value })} />
                      </Field>
                    </div>

                    {esServicio && (
                      <div className="mt-4">
                        <Field
                          label="Retención de IRPF"
                          hint={
                            draftReg.puedeRetener
                              ? "El 7% solo durante el año de alta y los dos siguientes. Después, 15%."
                              : "Desactivada: este cliente no está obligado a retener."
                          }
                        >
                          <div className="flex gap-2">
                            {[15, 7, 0].map((r) => (
                              <button key={r} disabled={!draftReg.puedeRetener}
                                onClick={() => setDraft({ ...draft, irpf: r })}
                                className={`flex-1 rounded-lg border px-3 py-2 text-sm font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
                                  draft.irpf === r && draftReg.puedeRetener
                                    ? "border-amber-700 bg-amber-950 text-amber-200"
                                    : "border-slate-700 bg-slate-950 text-slate-400 hover:text-slate-200"
                                }`}>
                                {r === 0 ? "Sin retención" : `−${r}%`}
                              </button>
                            ))}
                          </div>
                        </Field>
                      </div>
                    )}

                    {draftClient && draftClient.admin && (() => {
                      const d3 = draftClient.dir3 || {};
                      const faltan = ["contable", "gestor", "tramitadora"].filter((k) => !d3[k]);
                      return (
                        <div className={`mt-4 flex items-start gap-2 rounded-lg border p-3 text-xs ${
                          faltan.length ? "border-rose-900 bg-rose-950 text-rose-100" : "border-emerald-900 bg-emerald-950 text-emerald-100"
                        }`}>
                          {faltan.length ? <AlertTriangle size={14} className="mt-0.5 shrink-0" /> : <ShieldCheck size={14} className="mt-0.5 shrink-0" />}
                          <p>
                            {faltan.length ? (
                              <>
                                <span className="font-semibold">Faltan códigos DIR3.</span> {draftClient.name} es
                                administración pública: la factura va por FACe en formato Facturae y el registro la
                                rechaza sin oficina contable, órgano gestor y unidad tramitadora.
                                Pendientes: {faltan.join(", ")}. Añádelos en la ficha del cliente antes de emitir.
                              </>
                            ) : (
                              <>
                                Administración pública con DIR3 completos ({d3.contable} · {d3.gestor} · {d3.tramitadora}).
                                Recuerda que la factura debe entrar por FACe en formato Facturae firmado, no como PDF suelto.
                              </>
                            )}
                          </p>
                        </div>
                      );
                    })()}

                    <div className={`mt-4 flex items-start gap-2 rounded-lg border p-3 text-xs ${
                      draftReg.intra ? "border-violet-900 bg-violet-950 text-violet-200"
                        : draftReg.irpfRate > 0 ? "border-amber-900 bg-amber-950 text-amber-100"
                        : "border-slate-800 bg-slate-950 text-slate-400"
                    }`}>
                      <CircleDashed size={14} className="mt-0.5 shrink-0" />
                      <p>
                        {draftReg.ivaNota
                          ? draftReg.ivaNota
                          : esServicio
                          ? `Servicio prestado en España: IVA ${IVA}%.`
                          : `Cliente nacional: IVA general del ${IVA}%. Los precios de línea son tarifa mayorista (80% del neto de tienda).`}
                        {draftReg.irpfNota ? " " + draftReg.irpfNota : ""}
                      </p>
                    </div>

                    <div className="mt-5 flex items-center justify-between">
                      <h3 className="text-sm font-semibold text-white">Líneas</h3>
                      <Btn variant="subtle" onClick={() =>
                        esServicio
                          ? setDraft({ ...draft, itemsServ: [...draft.itemsServ, { ref: services[0].id, name: services[0].name, desc: services[0].desc, qty: 1, price: services[0].price, dto: 0, unidad: services[0].unidad, exento: false }] })
                          : setDraft({ ...draft, items: [...draft.items, { productId: products[0].sku, qty: 1, dto: 0 }] })
                      }>
                        <Plus size={14} /> {esServicio ? "Añadir concepto" : "Añadir ítem"}
                      </Btn>
                    </div>

                    {/* ---- Líneas de mercancía ---- */}
                    {!esServicio && (
                      <div className="mt-3 space-y-2">
                        {draft.items.map((l, i) => {
                          const p = products.find((x) => x.sku === l.productId) || products[0];
                          const corto = l.qty > p.stock;
                          return (
                            <div key={i} className="rounded-lg border border-slate-800 bg-slate-950 p-3">
                              <div className="flex gap-2">
                                <select className={inputCls} value={l.productId}
                                  onChange={(e) => { const it = [...draft.items]; it[i] = { ...it[i], productId: e.target.value }; setDraft({ ...draft, items: it }); }}>
                                  {products.map((pr) => <option key={pr.sku} value={pr.sku}>{pr.sku} — {pr.name}</option>)}
                                </select>
                                <button onClick={() => setDraft({ ...draft, items: draft.items.filter((_, j) => j !== i) })}
                                  className="shrink-0 rounded-lg border border-slate-800 px-2 text-slate-500 hover:border-rose-900 hover:text-rose-400" aria-label="Eliminar línea">
                                  <Trash2 size={15} />
                                </button>
                              </div>
                              <div className="mt-2 grid grid-cols-4 gap-2">
                                <div>
                                  <span className="text-xs text-slate-500">Uds.</span>
                                  <input type="number" min="1" className={`${inputCls} ${corto ? "border-amber-700" : ""}`} value={l.qty}
                                    onChange={(e) => { const it = [...draft.items]; it[i] = { ...it[i], qty: Math.max(1, Number(e.target.value) || 1) }; setDraft({ ...draft, items: it }); }} />
                                </div>
                                <div>
                                  <span className="text-xs text-slate-500">Tarifa B2B</span>
                                  <div className="rounded-lg border border-slate-800 bg-slate-900 px-3 py-2 text-right font-mono text-sm tabular-nums text-slate-300">{eur(p.b2b)}</div>
                                </div>
                                <div>
                                  <span className="text-xs text-slate-500">Dto. %</span>
                                  <input type="number" min="0" max="100" className={inputCls} value={l.dto}
                                    onChange={(e) => { const it = [...draft.items]; it[i] = { ...it[i], dto: Math.min(100, Math.max(0, Number(e.target.value) || 0)) }; setDraft({ ...draft, items: it }); }} />
                                </div>
                                <div>
                                  <span className="text-xs text-slate-500">Importe</span>
                                  <div className="rounded-lg border border-slate-800 bg-slate-900 px-3 py-2 text-right font-mono text-sm font-medium tabular-nums text-white">
                                    {eur(importeLinea({ qty: l.qty, price: p.b2b, dto: l.dto }))}
                                  </div>
                                </div>
                              </div>
                              <p className="mt-2 text-xs text-slate-500">
                                Stock: <span className={corto ? "font-mono text-amber-400" : "font-mono text-slate-400"}>{p.stock} uds.</span>
                                {corto && " — supera el stock disponible en tienda, revisa antes de emitir."}
                              </p>
                            </div>
                          );
                        })}
                        {draft.items.length === 0 && (
                          <p className="rounded-lg border border-dashed border-slate-800 py-6 text-center text-xs text-slate-500">
                            Añade el primer componente para empezar la factura.
                          </p>
                        )}
                      </div>
                    )}

                    {/* ---- Líneas de formación y servicios ---- */}
                    {esServicio && (
                      <div className="mt-3 space-y-2">
                        {draft.itemsServ.map((l, i) => {
                          const upd = (campo, valor) => {
                            const it = [...draft.itemsServ];
                            it[i] = { ...it[i], [campo]: valor };
                            setDraft({ ...draft, itemsServ: it });
                          };
                          return (
                            <div key={i} className="rounded-lg border border-slate-800 bg-slate-950 p-3">
                              <div className="flex gap-2">
                                <select className={inputCls} value={l.ref}
                                  onChange={(e) => {
                                    const s = services.find((x) => x.id === e.target.value);
                                    const it = [...draft.itemsServ];
                                    it[i] = s
                                      ? { ...it[i], ref: s.id, name: s.name, desc: s.desc, price: s.price, unidad: s.unidad, exento: s.exento }
                                      : { ...it[i], ref: "LIBRE", name: "", desc: "", unidad: "servicio" };
                                    setDraft({ ...draft, itemsServ: it });
                                  }}>
                                  {services.map((s) => <option key={s.id} value={s.id}>{s.id} — {s.name}</option>)}
                                  <option value="LIBRE">✎ Concepto libre</option>
                                </select>
                                <button onClick={() => setDraft({ ...draft, itemsServ: draft.itemsServ.filter((_, j) => j !== i) })}
                                  className="shrink-0 rounded-lg border border-slate-800 px-2 text-slate-500 hover:border-rose-900 hover:text-rose-400" aria-label="Eliminar línea">
                                  <Trash2 size={15} />
                                </button>
                              </div>

                              <input className={`${inputCls} mt-2`} placeholder="Concepto tal y como aparecerá en la factura"
                                value={l.name} onChange={(e) => upd("name", e.target.value)} />
                              <input className={`${inputCls} mt-2 text-xs`} placeholder="Detalle opcional: fechas, horas, nº de participantes…"
                                value={l.desc || ""} onChange={(e) => upd("desc", e.target.value)} />

                              <div className="mt-2 grid grid-cols-4 gap-2">
                                <div>
                                  <span className="text-xs text-slate-500">Cantidad</span>
                                  <input type="number" min="1" step="0.5" className={inputCls} value={l.qty}
                                    onChange={(e) => upd("qty", Math.max(0.5, Number(e.target.value) || 1))} />
                                </div>
                                <div>
                                  <span className="text-xs text-slate-500">Unidad</span>
                                  <select className={inputCls} value={l.unidad} onChange={(e) => upd("unidad", e.target.value)}>
                                    {["plaza", "jornada", "hora", "sesión", "servicio", "ud."].map((u) => <option key={u}>{u}</option>)}
                                  </select>
                                </div>
                                <div>
                                  <span className="text-xs text-slate-500">Precio</span>
                                  <input type="number" min="0" step="0.01" className={inputCls} value={l.price}
                                    onChange={(e) => upd("price", Math.max(0, Number(e.target.value) || 0))} />
                                </div>
                                <div>
                                  <span className="text-xs text-slate-500">Importe</span>
                                  <div className="rounded-lg border border-slate-800 bg-slate-900 px-3 py-2 text-right font-mono text-sm font-medium tabular-nums text-white">
                                    {eur(importeLinea(l))}
                                  </div>
                                </div>
                              </div>

                              <div className="mt-2 flex items-center justify-between gap-3">
                                <label className="flex items-center gap-2 text-xs text-slate-400">
                                  <span>Dto.</span>
                                  <input type="number" min="0" max="100" className={`${inputCls} w-20 py-1`} value={l.dto}
                                    onChange={(e) => upd("dto", Math.min(100, Math.max(0, Number(e.target.value) || 0)))} />
                                  <span>%</span>
                                </label>
                                <label className="flex cursor-pointer items-center gap-2 text-xs text-slate-400">
                                  <input type="checkbox" checked={!!l.exento} onChange={(e) => upd("exento", e.target.checked)}
                                    className="h-3.5 w-3.5 rounded border-slate-600 bg-slate-950" />
                                  Exento de IVA (art. 20.Uno.9º)
                                </label>
                              </div>
                            </div>
                          );
                        })}
                        {draft.itemsServ.length === 0 && (
                          <p className="rounded-lg border border-dashed border-slate-800 py-6 text-center text-xs text-slate-500">
                            Añade el primer taller, curso o servicio.
                          </p>
                        )}
                      </div>
                    )}

                    <div className="mt-5 space-y-1.5 border-t border-slate-800 pt-4 text-sm">
                      <div className="flex justify-between text-slate-400"><span>Subtotal</span><span className="font-mono tabular-nums">{eur(draftTot.bruto)}</span></div>
                      {draftTot.dto > 0 && (
                        <div className="flex justify-between text-slate-400"><span>Descuentos</span><span className="font-mono tabular-nums">−{eur(draftTot.dto)}</span></div>
                      )}
                      <div className="flex justify-between font-medium text-slate-200"><span>Base imponible</span><span className="font-mono tabular-nums">{eur(draftTot.base)}</span></div>
                      <div className="flex justify-between text-slate-400"><span>{draftReg.ivaEtiqueta}</span><span className="font-mono tabular-nums">{eur(draftTot.iva)}</span></div>
                      {draftReg.irpfRate > 0 && (
                        <div className="flex justify-between text-amber-300">
                          <span>Retención IRPF {draftReg.irpfRate}%</span>
                          <span className="font-mono tabular-nums">−{eur(draftTot.irpf)}</span>
                        </div>
                      )}
                      <div className="flex justify-between border-t border-slate-800 pt-2 text-lg font-semibold text-white">
                        <span>{draftReg.irpfRate > 0 ? "Total a percibir" : "Total"}</span>
                        <span className="font-mono tabular-nums">{eur(draftTot.total)}</span>
                      </div>
                      <p className="pt-1 text-right font-mono text-xs text-slate-500">Se emitirá como {draftNum}</p>
                    </div>

                    <div className="mt-4 flex flex-wrap gap-2">
                      <Btn onClick={() => emitirFactura("Pendiente")} disabled={!draftItems.length}><Send size={15} /> Emitir factura</Btn>
                      <Btn variant="ghost" onClick={() => emitirFactura("Borrador")} disabled={!draftItems.length}><Save size={15} /> Guardar borrador</Btn>
                      <Btn variant="ghost" onClick={() => setPreview({ ...draftInvoice, clientId: draft.clientId })} disabled={!draftItems.length}>
                        <Printer size={15} /> Vista de impresión
                      </Btn>
                    </div>
                  </Card>

                  <div className="xl:sticky xl:top-20 xl:self-start">
                    <div className="mb-2 flex items-center gap-2 text-xs text-slate-500">
                      <Eye size={13} /> Previsualización en vivo · así la recibirá el cliente
                    </div>
                    <div className="overflow-hidden rounded-xl border border-slate-800 shadow-2xl">
                      <InvoicePaper inv={draftInvoice} client={draftClient} emisor={emisor} compact />
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ==================== INVENTARIO ==================== */}
          {module === "inventario" && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h1 className="text-xl font-semibold tracking-tight text-white">Inventario</h1>
                  <p className="text-sm text-slate-400">{products.length} referencias sincronizadas · valor a coste {eur(kpi.stockCoste)}</p>
                </div>
                <div className="flex gap-2">
                  <Btn variant="ghost" onClick={() => setModal("producto")}><Plus size={15} /> Nuevo producto</Btn>
                  <Btn variant="shop" onClick={sincronizar}><RefreshCw size={15} className={sync.estado === "cargando" ? "animate-spin" : ""} /> Traer de Shopify</Btn>
                </div>
              </div>

              {bajoStock.length > 0 && (
                <div className="flex items-start gap-3 rounded-xl border border-amber-900 bg-amber-950 p-4">
                  <AlertTriangle size={17} className="mt-0.5 shrink-0 text-amber-400" />
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-amber-200">{bajoStock.length} referencias bajo mínimo, {agotados.length} a cero</p>
                    <p className="truncate text-xs text-amber-300">
                      Publicadas y sin stock: {agotados.slice(0, 6).map((p) => p.sku).join(" · ")}
                      {agotados.length > 6 && ` y ${agotados.length - 6} más`}
                    </p>
                  </div>
                </div>
              )}

              <Card>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-slate-800 text-left text-xs uppercase tracking-wide text-slate-500">
                        <th className="px-5 py-3 font-medium">SKU</th>
                        <th className="px-3 py-3 font-medium">Producto</th>
                        <th className="hidden px-3 py-3 font-medium lg:table-cell">Marca</th>
                        <th className="px-3 py-3 text-right font-medium">Stock</th>
                        <th className="px-3 py-3 text-right font-medium">Coste</th>
                        <th className="hidden px-3 py-3 text-right font-medium sm:table-cell">Neto</th>
                        <th className="px-3 py-3 text-right font-medium">PVP web</th>
                        <th className="px-3 py-3 text-right font-medium">Margen</th>
                        <th className="hidden px-5 py-3 text-right font-medium xl:table-cell">Valor</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800">
                      {products
                        .filter((p) => {
                          const q = busqueda.toLowerCase();
                          return !q || p.sku.toLowerCase().includes(q) || p.name.toLowerCase().includes(q);
                        })
                        .map((p) => {
                          const margen = ((p.neto - p.cost) / p.neto) * 100;
                          const bajo = p.stock <= p.min;
                          return (
                            <tr key={p.sku} className="hover:bg-slate-800">
                              <td className="px-5 py-3 font-mono text-xs text-slate-400">{p.sku}</td>
                              <td className="px-3 py-3">
                                <span className="text-slate-100">{p.name}</span>
                                {p.stock === 0 && <span className="ml-2 rounded bg-rose-950 px-1.5 py-0.5 text-xs text-rose-300">agotado</span>}
                                {p.stock > 0 && bajo && <span className="ml-2 rounded bg-amber-950 px-1.5 py-0.5 text-xs text-amber-300">reponer</span>}
                              </td>
                              <td className="hidden px-3 py-3 lg:table-cell">
                                <span className="rounded bg-slate-800 px-2 py-0.5 text-xs text-slate-400">{p.brand}</span>
                              </td>
                              <td className="px-3 py-3 text-right">
                                <span className={`font-mono tabular-nums ${bajo ? "text-amber-400" : "text-slate-200"}`}>{p.stock}</span>
                                <span className="ml-1 font-mono text-xs text-slate-600">/{p.min}</span>
                              </td>
                              <td className="px-3 py-3 text-right">
                                <span className="font-mono tabular-nums text-slate-400">{eur(p.cost)}</span>
                                {p.est && <span className="ml-1 text-slate-600" title="Coste estimado">~</span>}
                              </td>
                              <td className="hidden px-3 py-3 text-right font-mono tabular-nums text-slate-400 sm:table-cell">{eur(p.neto)}</td>
                              <td className="px-3 py-3 text-right font-mono tabular-nums text-slate-200">{eur(p.pvp)}</td>
                              <td className="px-3 py-3 text-right">
                                <span className={`font-mono tabular-nums ${margen >= 45 ? "text-emerald-400" : margen >= 30 ? "text-slate-300" : "text-amber-400"}`}>
                                  {margen.toFixed(1)}%
                                </span>
                              </td>
                              <td className="hidden px-5 py-3 text-right font-mono tabular-nums text-white xl:table-cell">{eur(p.stock * p.cost)}</td>
                            </tr>
                          );
                        })}
                    </tbody>
                  </table>
                </div>
                <div className="border-t border-slate-800 px-5 py-3 text-xs text-slate-500">
                  El símbolo ~ marca los costes estimados. Shopify no expone el coste unitario por esta conexión, así que el margen es orientativo hasta que introduzcas el coste real.
                </div>
              </Card>
            </div>
          )}

          {/* ==================== CONTACTOS ==================== */}
          {module === "contactos" && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h1 className="text-xl font-semibold tracking-tight text-white">Contactos B2B</h1>
                  <p className="text-sm text-slate-400">
                    {clients.length} cuentas · {clients.filter((c) => c.country !== "ES").length} con VAT intracomunitario ·{" "}
                    {clients.filter((c) => c.retiene).length} practican retención de IRPF
                  </p>
                </div>
                <Btn onClick={() => setModal("cliente")}><Plus size={15} /> Nuevo cliente</Btn>
              </div>

              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {clients
                  .filter((c) => !busqueda || c.name.toLowerCase().includes(busqueda.toLowerCase()))
                  .map((c) => {
                    const suyas = sales.filter((s) => s.clientId === c.id && s.estado !== "Borrador");
                    const facturado = suyas.reduce((s, i) => s + i.base, 0);
                    const retenido = suyas.reduce((s, i) => s + i.irpf, 0);
                    const n = sales.filter((s) => s.clientId === c.id).length;
                    return (
                      <Card key={c.id} className="p-4">
                        <div className="flex items-start gap-3">
                          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-800 text-slate-300">
                            <Building2 size={16} />
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-semibold text-white">{c.name}</p>
                            <p className="text-xs text-slate-500">{c.tipo} · {c.city}</p>
                          </div>
                          <span className="rounded border border-slate-700 px-1.5 py-0.5 font-mono text-xs text-slate-400">{c.country}</span>
                        </div>
                        <dl className="mt-4 space-y-1.5 text-xs">
                          <div className="flex justify-between gap-2"><dt className="text-slate-500">VAT / NIF</dt><dd className="truncate font-mono text-slate-300">{c.vat}</dd></div>
                          <div className="flex justify-between gap-2"><dt className="text-slate-500">Email</dt><dd className="truncate text-slate-300">{c.email}</dd></div>
                          <div className="flex justify-between gap-2">
                            <dt className="text-slate-500">Régimen</dt>
                            <dd className={c.country === "ES" ? "text-slate-300" : "text-violet-300"}>
                              {c.country === "ES" ? `IVA ${IVA}%` : c.vat ? "Intracom. 0%" : "IVA español"}
                            </dd>
                          </div>
                          <div className="flex justify-between gap-2">
                            <dt className="text-slate-500">Retención IRPF</dt>
                            <dd className={c.retiene ? "text-amber-300" : "text-slate-500"}>
                              {c.retiene ? "Sí, en servicios" : "No aplica"}
                            </dd>
                          </div>
                        </dl>
                        <div className="mt-4 flex items-end justify-between border-t border-slate-800 pt-3">
                          <div>
                            <p className="text-xs text-slate-500">Facturado 2026</p>
                            <p className="font-mono text-base font-semibold tabular-nums text-white">{eur(facturado)}</p>
                            {retenido > 0 && <p className="font-mono text-xs text-amber-400">{eur(retenido)} retenidos</p>}
                          </div>
                          <span className="font-mono text-xs text-slate-500">{n} fact.</span>
                        </div>
                      </Card>
                    );
                  })}
              </div>

              <Card className="p-5">
                <div className="flex items-start gap-3">
                  <Users size={16} className="mt-0.5 shrink-0 text-slate-500" />
                  <p className="text-xs leading-relaxed text-slate-400">
                    Aquí solo viven las cuentas mayoristas. Los compradores de la tienda son consumidores finales y no necesitan ficha fiscal:
                    sus datos se quedan en Shopify y llegan al ERP agregados como base imponible e IVA repercutido en el módulo de contabilidad.
                  </p>
                </div>
              </Card>
            </div>
          )}

          {/* ==================== CONTABILIDAD ==================== */}
          {module === "contabilidad" && (
            <div className="space-y-5">
              <div>
                <h1 className="text-xl font-semibold tracking-tight text-white">Contabilidad e impuestos</h1>
                <p className="text-sm text-slate-400">Liquidación trimestral de IVA con los dos canales · ejercicio 2026</p>
              </div>

              <Card>
                <div className="border-b border-slate-800 px-5 py-3.5">
                  <h2 className="text-sm font-semibold text-white">Modelo 303 — resumen por trimestre</h2>
                  <p className="text-xs text-slate-500">Tienda online más mayorista, frente al IVA deducible de compras</p>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-slate-800 text-left text-xs uppercase tracking-wide text-slate-500">
                        <th className="px-5 py-3 font-medium">Periodo</th>
                        <th className="px-3 py-3 text-right font-medium">Base online</th>
                        <th className="px-3 py-3 text-right font-medium">Base B2B</th>
                        <th className="px-3 py-3 text-right font-medium">Base formación</th>
                        <th className="px-3 py-3 text-right font-medium">IVA repercutido</th>
                        <th className="px-3 py-3 text-right font-medium">IVA soportado</th>
                        <th className="px-5 py-3 text-right font-medium">Resultado</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800">
                      {[1, 2, 3, 4].map((t) => {
                        const on = orders.filter((o) => trimestreDe(o.date) === t);
                        const todas = emitidas.filter((s) => trimestreDe(s.date) === t);
                        const b2 = todas.filter((s) => s.tipo === "bienes");
                        const sv = todas.filter((s) => s.tipo === "servicios");
                        const cs = purchases.filter((p) => trimestreDe(p.date) === t);
                        const bOn = on.reduce((s, o) => s + o.base, 0);
                        const bB2 = b2.reduce((s, i) => s + i.base, 0);
                        const bSv = sv.reduce((s, i) => s + i.base, 0);
                        const ir = on.reduce((s, o) => s + o.iva, 0) + todas.reduce((s, i) => s + i.iva, 0);
                        const is = cs.reduce((s, p) => s + (p.base * p.ivaRate) / 100, 0);
                        const res = ir - is;
                        const vacio = !on.length && !todas.length && !cs.length;
                        return (
                          <tr key={t} className={`hover:bg-slate-800 ${vacio ? "opacity-40" : ""}`}>
                            <td className="px-5 py-3">
                              <span className="font-medium text-slate-100">T{t} 2026</span>
                              <span className="ml-2 text-xs text-slate-500">{on.length} pedidos · {todas.length} facturas</span>
                            </td>
                            <td className="px-3 py-3 text-right font-mono tabular-nums text-cyan-300">{eur(bOn)}</td>
                            <td className="px-3 py-3 text-right font-mono tabular-nums text-slate-300">{eur(bB2)}</td>
                            <td className="px-3 py-3 text-right font-mono tabular-nums text-emerald-300">{eur(bSv)}</td>
                            <td className="px-3 py-3 text-right font-mono tabular-nums text-slate-200">{eur(ir)}</td>
                            <td className="px-3 py-3 text-right font-mono tabular-nums text-slate-400">{eur(is)}</td>
                            <td className="px-5 py-3 text-right">
                              <span className={`font-mono font-medium tabular-nums ${res >= 0 ? "text-white" : "text-emerald-400"}`}>{eur(res)}</span>
                              <span className="ml-2 text-xs text-slate-500">{vacio ? "—" : res >= 0 ? "a ingresar" : "a compensar"}</span>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                    <tfoot>
                      <tr className="border-t border-slate-700 bg-slate-950">
                        <td className="px-5 py-3 text-xs font-semibold uppercase tracking-wide text-slate-400">Acumulado</td>
                        <td className="px-3 py-3 text-right font-mono font-semibold tabular-nums text-cyan-300">{eur(orders.reduce((s, o) => s + o.base, 0))}</td>
                        <td className="px-3 py-3 text-right font-mono font-semibold tabular-nums text-white">
                          {eur(emitidas.filter((s) => s.tipo === "bienes").reduce((s, i) => s + i.base, 0))}
                        </td>
                        <td className="px-3 py-3 text-right font-mono font-semibold tabular-nums text-emerald-300">
                          {eur(emitidas.filter((s) => s.tipo === "servicios").reduce((s, i) => s + i.base, 0))}
                        </td>
                        <td className="px-3 py-3 text-right font-mono font-semibold tabular-nums text-white">
                          {eur(orders.reduce((s, o) => s + o.iva, 0) + emitidas.reduce((s, i) => s + i.iva, 0))}
                        </td>
                        <td className="px-3 py-3 text-right font-mono font-semibold tabular-nums text-slate-300">
                          {eur(purchases.reduce((s, p) => s + (p.base * p.ivaRate) / 100, 0))}
                        </td>
                        <td className="px-5 py-3 text-right font-mono font-semibold tabular-nums text-white">
                          {eur(orders.reduce((s, o) => s + o.iva, 0) + emitidas.reduce((s, i) => s + i.iva, 0) - purchases.reduce((s, p) => s + (p.base * p.ivaRate) / 100, 0))}
                        </td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              </Card>

              {/* ---------- Modelo 130 ---------- */}
              <Card>
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 px-5 py-3.5">
                  <div>
                    <h2 className="flex items-center gap-2 text-sm font-semibold text-white">
                      <Percent size={15} className="text-amber-400" /> Modelo 130 — pago fraccionado del IRPF
                    </h2>
                    <p className="text-xs text-slate-500">Estimación directa · cálculo acumulado desde el 1 de enero</p>
                  </div>
                  <span className="rounded-full border border-amber-900 bg-amber-950 px-2.5 py-1 text-xs text-amber-300">
                    Retenido por clientes: {eur(emitidas.reduce((s, i) => s + i.irpf, 0))}
                  </span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-slate-800 text-left text-xs uppercase tracking-wide text-slate-500">
                        <th className="px-5 py-3 font-medium">Periodo</th>
                        <th className="px-3 py-3 text-right font-medium">Ingresos acum.</th>
                        <th className="px-3 py-3 text-right font-medium">Gastos acum.</th>
                        <th className="px-3 py-3 text-right font-medium">Rendimiento</th>
                        <th className="px-3 py-3 text-right font-medium">20%</th>
                        <th className="px-3 py-3 text-right font-medium">− Retenciones</th>
                        <th className="px-3 py-3 text-right font-medium">− Pagos ant.</th>
                        <th className="px-5 py-3 text-right font-medium">A ingresar</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800">
                      {modelo130.map((m) => {
                        const futuro = m.t > trimestreDe(hoy);
                        return (
                          <tr key={m.t} className={`hover:bg-slate-800 ${futuro ? "opacity-40" : ""}`}>
                            <td className="px-5 py-3 font-medium text-slate-100">T{m.t} 2026</td>
                            <td className="px-3 py-3 text-right font-mono tabular-nums text-slate-300">{eur(m.ingresos)}</td>
                            <td className="px-3 py-3 text-right font-mono tabular-nums text-slate-400">{eur(m.gastos)}</td>
                            <td className={`px-3 py-3 text-right font-mono tabular-nums ${m.rendimiento >= 0 ? "text-slate-200" : "text-rose-400"}`}>{eur(m.rendimiento)}</td>
                            <td className="px-3 py-3 text-right font-mono tabular-nums text-slate-300">{eur(m.cuota)}</td>
                            <td className="px-3 py-3 text-right font-mono tabular-nums text-amber-400">−{eur(m.retenciones)}</td>
                            <td className="px-3 py-3 text-right font-mono tabular-nums text-slate-500">−{eur(m.anteriores)}</td>
                            <td className="px-5 py-3 text-right">
                              <span className="font-mono font-semibold tabular-nums text-white">{eur(m.aIngresar)}</span>
                              {m.resultado < 0 && <span className="ml-2 text-xs text-emerald-400">negativo</span>}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                <div className="border-t border-slate-800 px-5 py-3 text-xs leading-relaxed text-slate-500">
                  El 15% que te retienen los clientes de formación no es un coste: es IRPF adelantado. Aquí se descuenta de la
                  cuota del 130 y lo que sobre se recupera en la declaración de la renta. Dos matices que este cálculo simplifica:
                  el rendimiento debería salir de los libros de ingresos y gastos completos, con amortizaciones y gastos de
                  difícil justificación, y si más del 70% de tu facturación llevara retención podrías quedar exento de presentar
                  el 130 por la actividad profesional. Con la tienda en marcha ese no es tu caso.
                </div>
              </Card>

              <div className="grid gap-4 lg:grid-cols-3">
                <Card className="p-5">
                  <div className="flex items-center gap-2"><Globe size={15} className="text-violet-400" /><h2 className="text-sm font-semibold text-white">Modelo 349</h2></div>
                  <p className="mt-1 text-xs text-slate-500">Operaciones intracomunitarias declarables</p>
                  <p className="mt-3 font-mono text-2xl font-semibold tabular-nums text-white">
                    {eur(emitidas.filter((s) => s.intra).reduce((s, i) => s + i.base, 0))}
                  </p>
                  <div className="mt-3 space-y-1.5 border-t border-slate-800 pt-3 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="text-slate-400">Clave E · entregas de bienes</span>
                      <span className="font-mono tabular-nums text-slate-200">{eur(emitidas.filter((s) => s.clave349 === "E").reduce((s, i) => s + i.base, 0))}</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-slate-400">Clave S · prestación de servicios</span>
                      <span className="font-mono tabular-nums text-slate-200">{eur(emitidas.filter((s) => s.clave349 === "S").reduce((s, i) => s + i.base, 0))}</span>
                    </div>
                  </div>
                  <p className="mt-3 text-xs text-slate-500">
                    {emitidas.filter((s) => s.intra).length} operaciones a{" "}
                    {new Set(emitidas.filter((s) => s.intra).map((s) => { const c = clients.find((x) => x.id === s.clientId); return c && c.country; })).size} estados miembros.
                    Los cursos a empresas de la UE van con clave S, no con clave E.
                  </p>
                </Card>

                <Card className="p-5">
                  <div className="flex items-center gap-2"><Wallet size={15} className="text-emerald-400" /><h2 className="text-sm font-semibold text-white">Margen bruto estimado</h2></div>
                  <p className="mt-1 text-xs text-slate-500">Ventas menos coste de la mercancía</p>
                  {(() => {
                    const ingB2B = sales.filter((s) => s.estado !== "Borrador").reduce((s, i) => s + i.base, 0);
                    const cogB2B = sales.filter((s) => s.estado !== "Borrador").reduce(
                      (s, i) => s + i.items.reduce((a, l) => { const p = products.find((x) => x.sku === l.sku); return a + l.qty * (p ? p.cost : 0); }, 0), 0);
                    const ingOn = orders.reduce((s, o) => s + o.base, 0);
                    const cogOn = ingOn * 0.58; // ratio medio de coste sobre neto del catálogo
                    const ing = ingB2B + ingOn, cog = cogB2B + cogOn;
                    return (
                      <>
                        <p className="mt-3 font-mono text-2xl font-semibold tabular-nums text-white">{eur(ing - cog)}</p>
                        <p className="mt-1 text-xs text-slate-500">{(((ing - cog) / ing) * 100).toFixed(1)}% sobre ventas · sujeto a costes reales</p>
                      </>
                    );
                  })()}
                </Card>

                <Card className="p-5">
                  <div className="flex items-center gap-2"><Layers size={15} className="text-cyan-400" /><h2 className="text-sm font-semibold text-white">Próximos vencimientos</h2></div>
                  <ul className="mt-3 space-y-2.5 text-xs">
                    <li className="flex items-center justify-between"><span className="text-slate-300">Modelo 303 · T3</span><span className="font-mono text-slate-500">20 oct 2026</span></li>
                    <li className="flex items-center justify-between"><span className="text-slate-300">Modelo 349 · T3</span><span className="font-mono text-slate-500">20 oct 2026</span></li>
                    <li className="flex items-center justify-between"><span className="text-slate-300">Modelo 130 · pago fraccionado IRPF</span><span className="font-mono text-slate-500">20 oct 2026</span></li>
                    <li className="flex items-center justify-between border-t border-slate-800 pt-2.5"><span className="text-slate-300">Modelo 390 · resumen anual</span><span className="font-mono text-slate-500">30 ene 2027</span></li>
                  </ul>
                </Card>
              </div>

              <div className="grid gap-4 lg:grid-cols-2">
                <Card className="p-5">
                  <div className="flex items-center gap-2">
                    <Settings size={15} className="text-cyan-400" />
                    <h2 className="text-sm font-semibold text-white">Datos de facturación</h2>
                  </div>
                  <p className="mt-1 text-xs text-slate-500">Lo que se imprime en cada factura emitida</p>
                  <div className="mt-4 grid gap-3 sm:grid-cols-2">
                    <Field label="IBAN de cobro" hint={emisor.iban ? "" : "Sin IBAN, el cliente no sabe dónde pagarte"}>
                      <input className={inputCls} placeholder="ES00 0000 0000 0000 0000 0000"
                        value={emisor.iban} onChange={(e) => setEmisor({ ...emisor, iban: e.target.value })} />
                    </Field>
                    <Field label="Vencimiento (días)">
                      <input type="number" min="0" max="120" className={inputCls} value={emisor.vencimiento}
                        onChange={(e) => setEmisor({ ...emisor, vencimiento: Math.max(0, Number(e.target.value) || 0) })} />
                    </Field>
                    <Field label="Nombre fiscal">
                      <input className={inputCls} value={emisor.nombre} onChange={(e) => setEmisor({ ...emisor, nombre: e.target.value })} />
                    </Field>
                    <Field label="NIF">
                      <input className={inputCls} value={emisor.nif} onChange={(e) => setEmisor({ ...emisor, nif: e.target.value })} />
                    </Field>
                  </div>
                  {!emisor.iban && (
                    <p className="mt-3 rounded-lg border border-amber-900 bg-amber-950 px-3 py-2 text-xs text-amber-200">
                      Rellena el IBAN: es lo primero que busca cualquier administración pública antes de tramitar el pago.
                    </p>
                  )}
                </Card>

                <Card className="p-5">
                  <div className="flex items-center gap-2">
                    <Building2 size={15} className="text-amber-400" />
                    <h2 className="text-sm font-semibold text-white">Factura electrónica · FACe</h2>
                  </div>
                  <p className="mt-1 text-xs text-slate-500">
                    Cinco de tus clientes de talleres son ayuntamientos. Sus facturas no valen en PDF: van en
                    Facturae firmado y entran por FACe con los tres códigos DIR3.
                  </p>
                  <ul className="mt-4 space-y-2 text-xs">
                    {clients.filter((c) => c.admin).map((c) => {
                      const d3 = c.dir3 || {};
                      const ok = d3.contable && d3.gestor && d3.tramitadora;
                      return (
                        <li key={c.id} className="flex items-start justify-between gap-2">
                          <span className="min-w-0 flex-1 truncate text-slate-300">{c.name}</span>
                          <span className={`shrink-0 font-mono ${ok ? "text-emerald-400" : "text-rose-400"}`}>
                            {ok ? `${d3.contable} · ${d3.gestor} · ${d3.tramitadora}` : "faltan códigos"}
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                  <p className="mt-3 border-t border-slate-800 pt-3 text-xs text-slate-500">
                    Hoy generas el Facturae con B2Brouter. Ese paso se podría automatizar: tienen API y el ERP
                    ya guarda los DIR3, el NIF y las líneas que hacen falta.
                  </p>
                </Card>
              </div>

              <div className="grid gap-4 lg:grid-cols-2">
                <Card className="p-5">
                  <div className="flex items-center gap-2">
                    <ShieldCheck size={15} className="text-emerald-400" />
                    <h2 className="text-sm font-semibold text-white">Preparación para Verifactu</h2>
                  </div>
                  <p className="mt-1 text-xs text-slate-500">
                    El RD-ley 15/2025 aplazó la obligación: 1 de enero de 2027 para sociedades y 1 de julio de 2027 para
                    autónomos. Tienes margen, pero conviene llegar con los deberes hechos.
                  </p>
                  <ul className="mt-4 space-y-2 text-xs">
                    {[
                      ["Series correlativas y sin huecos", true],
                      ["Numeración calculada, no manual", true],
                      ["Menciones legales de IVA e IRPF en la factura", true],
                      ["Facturas rectificativas con referencia al original", true],
                      ["Registro de facturación encadenado con huella", false],
                      ["Código QR y remisión a la AEAT", false],
                      ["Registros inalterables en almacenamiento persistente", false],
                    ].map(([t, ok]) => (
                      <li key={t} className="flex items-start gap-2">
                        {ok
                          ? <Check size={13} className="mt-0.5 shrink-0 text-emerald-400" />
                          : <CircleDashed size={13} className="mt-0.5 shrink-0 text-slate-600" />}
                        <span className={ok ? "text-slate-300" : "text-slate-500"}>{t}</span>
                      </li>
                    ))}
                  </ul>
                  <p className="mt-3 border-t border-slate-800 pt-3 text-xs text-slate-500">
                    Los tres pendientes necesitan backend: hoy los datos viven en memoria y se pierden al recargar.
                  </p>
                </Card>
              </div>

              <Card className="p-5">
                <div className="flex items-start gap-2">
                  <Info size={15} className="mt-0.5 shrink-0 text-slate-500" />
                  <p className="text-xs leading-relaxed text-slate-400">
                    Los pedidos de la tienda se registran con el importe cobrado, del que se extrae la base al {IVA}%. Tres puntos
                    que este resumen no resuelve solo: las ventas a consumidores de otros países de la UE pueden entrar en el
                    régimen OSS con el tipo del país de destino; las importaciones fuera de la UE liquidan el IVA en aduana; y la
                    formación solo queda exenta de IVA cuando encaja en el art. 20.Uno.9º, cosa que un curso de dron privado no
                    suele cumplir. La casilla «exento» de cada línea está ahí para el caso en que tu gestoría te diga que sí.
                    Los envíos a Canarias, Ceuta y Melilla salen sin IVA automáticamente: el programa lo detecta por el
                    código postal del cliente, no por el país.
                  </p>
                </div>
              </Card>
            </div>
          )}
        </main>
      </div>

      {/* ---------- Modales ---------- */}
      {modal === "producto" && (
        <NuevoProducto onClose={() => setModal(null)}
          onSave={(p) => { setProducts((prev) => [...prev, p]); setModal(null); setModule("inventario"); }} />
      )}
      {modal === "cliente" && (
        <NuevoCliente onClose={() => setModal(null)}
          onSave={(c) => {
            setClients((prev) => {
              const max = prev.reduce((m, x) => Math.max(m, Number(String(x.id).slice(1)) || 0), 0);
              return [...prev, { ...c, id: "C" + String(max + 1).padStart(2, "0") }];
            });
            setModal(null);
            setModule("contactos");
          }} />
      )}
      {modal && modal.tipo === "rectificar" && (
        <Rectificativa
          original={sales.find((s) => s.num === modal.num)}
          client={clients.find((c) => c.id === (sales.find((s) => s.num === modal.num) || {}).clientId)}
          numero={siguienteNumero(sales, "rectificativa", EJERCICIO)}
          onClose={() => setModal(null)}
          onConfirm={(motivo) => rectificar(sales.find((s) => s.num === modal.num), motivo)}
        />
      )}
      {modal && modal.tipo === "push" && (() => {
        const p = products.find((x) => x.sku === modal.sku);
        const est = pushing && pushing.sku === modal.sku ? pushing.estado : null;
        return (
          <Modal title="Escribir stock en Shopify" onClose={() => { setModal(null); setPushing(null); }}>
            <p className="text-sm text-slate-300">
              Vas a fijar la cantidad disponible de <span className="font-mono text-white">{p.sku}</span> en Shopify a{" "}
              <span className="font-mono font-semibold text-white">{p.stock} uds.</span>, sobrescribiendo lo que haya ahora en el almacén.
            </p>
            <p className="mt-2 text-xs text-slate-500">
              La operación se registra en Shopify con motivo «corrección» y falla de forma segura si el stock ha cambiado entre la lectura y la escritura.
            </p>
            {est === "ok" && <p className="mt-3 rounded-lg border border-emerald-900 bg-emerald-950 px-3 py-2 text-xs text-emerald-200">Stock actualizado en la tienda.</p>}
            {est === "error" && <p className="mt-3 rounded-lg border border-rose-900 bg-rose-950 px-3 py-2 text-xs text-rose-200">{pushing.msg}</p>}
            <div className="mt-5 flex justify-end gap-2">
              <Btn variant="ghost" onClick={() => { setModal(null); setPushing(null); }}>Cancelar</Btn>
              <Btn variant="shop" disabled={est === "cargando" || est === "ok"} onClick={() => enviarStockAShopify(p)}>
                <Upload size={15} /> {est === "cargando" ? "Escribiendo…" : "Confirmar y escribir"}
              </Btn>
            </div>
          </Modal>
        );
      })()}
    </div>
  );
}

/* ==================================================================
   Formularios
   ================================================================== */

function NuevoProducto({ onClose, onSave }) {
  const [f, setF] = useState({ sku: "", name: "", cat: "Baterías", brand: "KoneX", stock: 0, min: 10, cost: 0, pvp: 0 });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const neto = f.pvp > 0 ? f.pvp / (1 + IVA / 100) : 0;
  const margen = neto > 0 ? ((neto - f.cost) / neto) * 100 : 0;
  const valido = f.sku.trim() && f.name.trim() && Number(f.pvp) > 0;

  return (
    <Modal title="Nuevo producto" onClose={onClose}>
      <div className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="SKU"><input className={inputCls} placeholder="MTR-KX-2306-1750" value={f.sku} onChange={set("sku")} /></Field>
          <Field label="Marca">
            <select className={inputCls} value={f.brand} onChange={set("brand")}>
              {["KoneX", "DJI", "RadioMaster", "BetaFPV", "Foxeer", "Gemfan", "HQProp", "TrueRC", "Sequre", "Otra"].map((c) => <option key={c}>{c}</option>)}
            </select>
          </Field>
        </div>
        <Field label="Nombre"><input className={inputCls} placeholder="Motor KoneX 2306 1750KV" value={f.name} onChange={set("name")} /></Field>
        <Field label="Categoría">
          <select className={inputCls} value={f.cat} onChange={set("cat")}>
            {["Baterías", "Frames", "Motores", "Electrónica", "Antenas", "Vídeo", "Cámaras", "Hélices", "Emisoras", "Accesorios", "Cables", "Ropa", "Kits", "Drones", "Packs", "Gafas FPV"].map((c) => <option key={c}>{c}</option>)}
          </select>
        </Field>
        <div className="grid grid-cols-2 gap-4">
          <Field label="Stock inicial"><input type="number" className={inputCls} value={f.stock} onChange={set("stock")} /></Field>
          <Field label="Stock mínimo"><input type="number" className={inputCls} value={f.min} onChange={set("min")} /></Field>
          <Field label="Coste unitario"><input type="number" step="0.01" className={inputCls} value={f.cost} onChange={set("cost")} /></Field>
          <Field label="PVP web (IVA incl.)" hint={f.pvp > 0 ? `Neto ${eur(neto)} · margen ${margen.toFixed(1)}%` : "Igual que en la tienda"}>
            <input type="number" step="0.01" className={inputCls} value={f.pvp} onChange={set("pvp")} />
          </Field>
        </div>
        <div className="flex justify-end gap-2 pt-1">
          <Btn variant="ghost" onClick={onClose}>Cancelar</Btn>
          <Btn disabled={!valido} onClick={() => {
            const pvp = Number(f.pvp), n = pvp / (1 + IVA / 100);
            onSave({
              id: f.sku, sku: f.sku, name: f.name, cat: f.cat, brand: f.brand,
              stock: Number(f.stock), min: Number(f.min), pvp,
              neto: +n.toFixed(2), b2b: +(n * 0.8).toFixed(2), cost: Number(f.cost), est: false,
            });
          }}>
            <Check size={15} /> Guardar producto
          </Btn>
        </div>
      </div>
    </Modal>
  );
}

function NuevoCliente({ onClose, onSave }) {
  const [f, setF] = useState({
    name: "", vat: "", country: "ES", dir: "", cp: "", city: "", email: "",
    tipo: "Tienda", persona: "empresa", retiene: true,
    admin: false, dir3: { contable: "", gestor: "", tramitadora: "" },
  });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const valido = f.name.trim() && f.vat.trim() && f.email.includes("@") && f.dir.trim();

  // La retención solo tiene sentido en clientes españoles que sean
  // empresarios, profesionales o administraciones.
  const puedeRetener = f.country === "ES" && f.persona === "empresa";

  return (
    <Modal title="Nuevo cliente" onClose={onClose}>
      <div className="space-y-4">
        <Field label="Razón social o nombre"><input className={inputCls} placeholder="FPV Shop Wien GmbH" value={f.name} onChange={set("name")} /></Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            label="NIF / VAT intracomunitario"
            hint={
              f.country === "ES"
                ? `Se facturará con IVA ${IVA}%`
                : f.vat.trim()
                ? "Con VAT válido: 0% e inversión del sujeto pasivo"
                : "Sin VAT válido en el VIES se repercute el IVA español"
            }
          >
            <input className={inputCls} placeholder="ATU12345678" value={f.vat} onChange={set("vat")} />
          </Field>
          <Field label="País">
            <select className={inputCls} value={f.country} onChange={set("country")}>
              {["ES", "DE", "FR", "IT", "PT", "NL", "SE", "AT", "BE", "PL", "GB", "CH", "US"].map((c) => <option key={c}>{c}</option>)}
            </select>
          </Field>
          <Field label="Dirección fiscal" hint="Obligatoria en la factura"><input className={inputCls} placeholder="Landsberger Str. 302" value={f.dir} onChange={set("dir")} /></Field>
          <Field label="Código postal"><input className={inputCls} placeholder="80687" value={f.cp} onChange={set("cp")} /></Field>
          <Field label="Ciudad"><input className={inputCls} placeholder="Wien" value={f.city} onChange={set("city")} /></Field>
          <Field label="Tipo de cuenta">
            <select className={inputCls} value={f.tipo} onChange={set("tipo")}>
              {["Tienda", "Distribuidor", "Taller", "Equipo de carreras", "Centro educativo", "Administración", "Entidad", "Operador", "Particular"].map((c) => <option key={c}>{c}</option>)}
            </select>
          </Field>
        </div>
        <Field label="Email de contacto"><input className={inputCls} placeholder="compras@empresa.com" value={f.email} onChange={set("email")} /></Field>

        <div className="rounded-lg border border-slate-800 bg-slate-950 p-3">
          <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-200">
            <input type="checkbox" checked={f.admin}
              onChange={(e) => setF({ ...f, admin: e.target.checked })}
              className="h-3.5 w-3.5 rounded border-slate-600 bg-slate-950" />
            Administración pública (factura electrónica por FACe)
          </label>
          {f.admin && (
            <div className="mt-3 grid gap-2 sm:grid-cols-3">
              {[
                ["contable", "Oficina contable"],
                ["gestor", "Órgano gestor"],
                ["tramitadora", "Unidad tramitadora"],
              ].map(([k, label]) => (
                <div key={k}>
                  <span className="text-xs text-slate-500">{label}</span>
                  <input className={inputCls} placeholder="L01081141" value={f.dir3[k]}
                    onChange={(e) => setF({ ...f, dir3: { ...f.dir3, [k]: e.target.value.trim() } })} />
                </div>
              ))}
            </div>
          )}
          {f.admin && (
            <p className="mt-2 text-xs text-slate-500">
              Los tres códigos vienen en el pliego o en el DIR3 del organismo. Suelen coincidir, pero en
              ayuntamientos grandes cambian por departamento.
            </p>
          )}
        </div>

        <div className="rounded-lg border border-slate-800 bg-slate-950 p-3">
          <span className="mb-2 block text-xs font-medium uppercase tracking-wide text-slate-400">Condición del destinatario</span>
          <div className="flex gap-2">
            {[
              { id: "empresa", label: "Empresa o profesional" },
              { id: "particular", label: "Particular" },
            ].map((o) => (
              <button key={o.id} onClick={() => setF({ ...f, persona: o.id, retiene: o.id === "empresa" && f.country === "ES" })}
                className={`flex-1 rounded-lg border px-3 py-2 text-sm ${
                  f.persona === o.id ? "border-cyan-600 bg-cyan-950 text-cyan-100" : "border-slate-700 text-slate-400 hover:text-slate-200"
                }`}>
                {o.label}
              </button>
            ))}
          </div>
          <label className={`mt-3 flex items-start gap-2 text-xs ${puedeRetener ? "cursor-pointer text-slate-300" : "cursor-not-allowed text-slate-600"}`}>
            <input type="checkbox" disabled={!puedeRetener} checked={puedeRetener && f.retiene}
              onChange={(e) => setF({ ...f, retiene: e.target.checked })}
              className="mt-0.5 h-3.5 w-3.5 rounded border-slate-600 bg-slate-950" />
            <span>
              Practica retención de IRPF en las facturas de formación y servicios.
              {!puedeRetener && " Solo aplica a empresas, profesionales y administraciones establecidos en España."}
            </span>
          </label>
        </div>

        <div className="flex justify-end gap-2 pt-1">
          <Btn variant="ghost" onClick={onClose}>Cancelar</Btn>
          <Btn disabled={!valido} onClick={() => onSave({ ...f, retiene: puedeRetener && f.retiene })}><Check size={15} /> Guardar cliente</Btn>
        </div>
      </div>
    </Modal>
  );
}

/* ------------------------- Rectificativa ------------------------- */

function Rectificativa({ original, client, numero, onClose, onConfirm }) {
  const [motivo, setMotivo] = useState("Anulación por acuerdo con el cliente");
  if (!original) return null;
  return (
    <Modal title="Emitir factura rectificativa" onClose={onClose}>
      <div className="space-y-4">
        <div className="rounded-lg border border-slate-800 bg-slate-950 p-3 text-sm">
          <p className="text-slate-300">
            Rectificas la factura <span className="font-mono text-white">{original.num}</span>
            {client ? <> a <span className="text-white">{client.name}</span></> : null}, de {eur(original.total)}.
          </p>
          <p className="mt-1.5 text-xs text-slate-500">
            Se emitirá <span className="font-mono text-slate-300">{numero}</span> con las mismas líneas en negativo, el mismo
            régimen fiscal{original.irpfRate > 0 ? ` y la misma retención del ${original.irpfRate}%` : ""}.
            {original.tipo === "bienes" ? " El stock vuelve al almacén." : ""}
          </p>
        </div>
        <Field label="Motivo de la rectificación" hint="Se imprime en la factura, art. 15 del RD 1619/2012">
          <input className={inputCls} value={motivo} onChange={(e) => setMotivo(e.target.value)} />
        </Field>
        <div className="flex justify-end gap-2 pt-1">
          <Btn variant="ghost" onClick={onClose}>Cancelar</Btn>
          <Btn variant="danger" disabled={!motivo.trim()} onClick={() => onConfirm(motivo.trim())}>
            <Undo2 size={15} /> Emitir rectificativa
          </Btn>
        </div>
      </div>
    </Modal>
  );
}
