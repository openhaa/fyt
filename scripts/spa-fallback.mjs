// O GitHub Pages entrega 404.html para endereços que não são arquivos; com uma cópia do index, /treino abre direto.
import { copyFileSync } from "node:fs";
copyFileSync("dist/index.html", "dist/404.html");
