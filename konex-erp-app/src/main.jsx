import React from "react";
import { createRoot } from "react-dom/client";
import KonexERP from "./KonexERP.jsx";
import "./index.css";

createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <KonexERP />
  </React.StrictMode>
);
