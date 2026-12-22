<img src="public/favicon.svg" width="72" height="72" alt="">

# Estiba

**Planificador de acomodo de carga en contenedores marítimos.** Capturas tus cajas y tarimas (o las importas de un CSV), eliges un contenedor de 20', 40' o 40' HC, y Estiba las acomoda respetando si se pueden voltear, si aguantan algo encima y cuánto peso. Centra el peso, te dice cuántos contenedores hacen falta si no cabe todo, lo muestra en 3D paso a paso desde la puerta y saca una hoja de carga para imprimir. Todo se calcula en tu navegador: no se sube nada.

🔗 **Pruébalo:** https://christianivandev.github.io/estiba/

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/principal-oscuro.png">
  <img alt="Estiba con el ejemplo de tequila: a la izquierda la lista de carga con dos tipos de tarima y una caja de material promocional; a la derecha un contenedor de 40' en 3D con las tarimas a dos niveles y las cajas junto a la puerta, y abajo el volumen usado, el peso, el centro de gravedad y el número de contenedores" src="docs/principal-claro.png">
</picture>

## Qué hace

- **La carga, renglón por renglón:** caja o tarima, largo, ancho y alto en centímetros, peso de cada pieza y cantidad. Para cada renglón se marca:
  - si **se puede voltear** (acostar o poner de lado). Girar sobre su base siempre se puede;
  - si **admite carga encima**;
  - **cuánto aguanta encima**, en kilos. El peso de lo que va arriba baja por la columna y se reparte según el área de apoyo, así que una tarima de abajo carga también lo que trae la de en medio.
- **Importar y exportar CSV:** acepta coma, punto y coma o tabulador, encabezados con o sin acentos, «sí/no», «x» o «1/0», y decimales con punto o coma. Con la lista vacía, el botón baja una plantilla.
- **Tres contenedores secos** con medidas internas, claro de la puerta, tara y carga útil publicadas por [Ocean Network Express](https://www.one-line.com/en/container-information) (consultado el 18 de diciembre de 2026):

  | | Interior (cm) | Puerta (cm) | Carga útil |
  | --- | --- | --- | --- |
  | 20' | 589.8 × 235 × 239 | 234 × 228 | 28,330 kg |
  | 40' | 1,203.2 × 235 × 239 | 234 × 228 | 26,840 kg |
  | 40' HC | 1,203.2 × 235 × 269.5 | 234 × 258.5 | 28,800 kg |

  Cada contenedor físico varía unos milímetros y unos kilos: para un embarque real manda su placa CSC.
- **Si no cabe todo**, sigue llenando contenedores del mismo tipo y dice cuántos hacen falta. Lo que no entra en ninguno sale con su motivo: no pasa por la puerta, no cabe adentro o pesa más que la carga útil.
- **El peso, centrado:** cuando la carga no llena el largo, el bloque se recorre hacia el centro y la hoja indica cuántos centímetros calzar al fondo. Una barra muestra dónde queda el centro de gravedad y avisa si se carga hacia el fondo o la puerta.
- **En 3D**, con three.js: se gira, se acerca y se mueve con el ratón o con los dedos. Hay vistas desde la puerta, de lado y desde arriba, y un **paso a paso** con el orden de carga, que marca cada pieza y dice dónde va.
- **La hoja de carga:** la lista de mercancía, y por contenedor sus cifras, una vista de lado y otra desde arriba con el número de paso de cada pieza, y la tabla de carga con posición, giro y peso. Sale al imprimir (o al guardar como PDF).
- **Se comparte con un enlace:** el plan va comprimido en la dirección, después del `#`. Quien lo abra ve la misma carga.
- Tres ejemplos inventados: muebles de oficina en un 20', tequila en tarimas en un 40' y refacciones pesadas que piden dos 40' HC.
- Modo claro y oscuro, y se usa bien en el celular.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/puerta-oscuro.png">
  <img alt="El paso a paso desde la puerta: el contenedor visto de frente con la mitad de la carga puesta, la pieza del paso 33 marcada y abajo el texto «Paso 33 de 60: Material promocional #3, a 923 cm del fondo, en el piso»" src="docs/puerta-claro.png">
</picture>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/varios-oscuro.png">
  <img alt="El ejemplo de refacciones: dos pestañas, 40' HC #1 y #2. El primero lleva las cajas de madera con monoblock a dos niveles y llega al 100 % de la carga útil con solo 30 % del volumen; el aviso dice que hacen falta 2 contenedores" src="docs/varios-claro.png">
</picture>

<p>
  <img alt="La hoja de carga impresa del ejemplo de muebles: la tabla de mercancía, las vistas de lado y desde arriba con el número de paso en cada pieza, y la tabla con el orden de carga" src="docs/hoja.png" width="420">
  <img alt="Estiba en el celular: el selector de contenedor, el 3D, los controles del paso a paso y las cifras en dos columnas" src="docs/movil.png" width="240">
</p>

## Cómo acomoda

Es una heurística de **puntos extremos**, la misma familia que se usa en logística para el empaquetado en 3D:

1. Cada pieza se pone en el punto libre **más al fondo, más abajo y más a la izquierda** donde quepa. Así la carga crece en paredes desde el fondo hacia la puerta, que es como se carga con montacargas.
2. Antes de aceptar un lugar se revisa que la pieza no choque con nada, que **pase por la puerta** en esa posición y, si no va en el piso, que lo de abajo la sostenga (85 % de su base y el centro apoyado), que se pueda estibar y que **nadie en la columna pase su peso máximo encima**. Tampoco se pasa de la carga útil.
3. Se prueban cinco combinaciones de orden (por volumen, por base, por peso) y de preferencia de giro. Gana la que mete más volumen, y entre las que casi empatan, la de peso más centrado.
4. Lo que no se puede estibar va al final, para que quede arriba o junto a la puerta.
5. El orden de carga es del fondo a la puerta y de abajo hacia arriba, sin que nada se cargue antes que lo que lo sostiene.

El cálculo corre en un **Web Worker**, así que la página no se congela: 1,500 cajas en un 40' HC tardan un par de segundos. Un revisor aparte, que no comparte código con el algoritmo, comprueba cada resultado antes de mostrarlo.

Es una heurística: no garantiza el acomodo óptimo, y con cargas muy justas puede pedir un contenedor más de los necesarios. Tampoco sustituye la revisión de quien estiba ni el trincado.

## Descargo de responsabilidad

Estiba propone un acomodo geométrico; no calcula sujeción, trincado ni distribución de peso, y no sustituye un plan de estiba revisado. Las medidas de los contenedores son de referencia. Confirma siempre con la naviera, tu agente de carga y la placa CSC del contenedor. Se usa bajo tu responsabilidad, tal cual y sin garantía. La página pide aceptar este aviso antes de usarla.

## Privacidad y seguridad

- No hay cuentas, cookies, analítica, base de datos ni servidor propio. La carga se procesa solo en tu navegador. Lo único que se guarda, en tu propio navegador, es la fecha en que aceptaste el descargo de responsabilidad, para no volver a pedírtelo.
- El plan vive en la parte de la dirección después del `#`, que el navegador nunca manda al servidor. Al abrir un enlace, cada valor se limpia y se acota antes de usarse.
- El CSV se lee en tu equipo. Al exportar, las celdas que empiezan con `=`, `+`, `-` o `@` se protegen para que Excel no las tome como fórmulas.
- La página tiene un aviso de privacidad en el pie. Las fuentes se sirven desde el mismo sitio.
- La versión publicada trae una política de seguridad del contenido: solo corre el código de la propia página y no se conecta a ningún otro sitio.

## Cómo está hecho

- **React y TypeScript**, con **Vite**. El 3D es **three.js** con mallas por instancias: miles de piezas en pocas llamadas de dibujo, y solo se redibuja cuando algo cambia.
- **Lógica pura y probada** en `src/core`:
  - `contenedores`: medidas y carga útil, con su fuente;
  - `acomodo`: el algoritmo de puntos extremos, el centrado y el orden de carga;
  - `revisar`: el revisor independiente;
  - `csv` y `enlace`: importar, exportar y compartir;
  - `ejemplos`: las tres cargas inventadas.

**Pruebas (Vitest):** 14. Revisan:
- que ninguna pieza se encime con otra ni se salga del contenedor;
- que se respete la carga útil y se pidan más contenedores cuando hace falta;
- que nada vaya encima de lo que no se estiba, y que ninguna pieza cargue más de lo que aguanta;
- que lo que no se voltea no se voltee y que lo que no pasa por la puerta se reporte;
- que los tres ejemplos se acomoden sin problemas;
- el CSV con separadores, decimales y acentos distintos, y la protección contra fórmulas;
- que el enlace vaya y vuelva igual, y que uno inválido no rompa nada.

## Desarrollo

```bash
npm install
npm run dev
npm test
npm run build
npm run screenshots     # capturas del README, con npm run dev corriendo
```

---

Hecho por [Christian Ivan Espinoza Gaytan](https://github.com/ChristianIvanDev). Licencia MIT.
