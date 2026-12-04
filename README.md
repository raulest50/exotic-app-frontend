# FrontEnd Para Procesos Internos de ProduccionPage

## Versiones de la aplicación

Inicio muestra dos etiquetas, `Front` y `Back`. Cada una abre un diálogo con
la procedencia de la construcción, el número de CI, el commit completo y las
fechas disponibles. Las fechas se presentan en `America/Bogota`; la fecha del
commit y la de construcción son datos distintos. Los metadatos son opcionales:
una consulta fallida o un backend anterior no bloquean Inicio ni cierran la sesión.

La versión del frontend compilado corresponde al código cargado en la pestaña.
En desarrollo se muestra `Front dev` y los detalles locales de Git se consultan
al abrir o actualizar el diálogo, sin depender de GitHub. Los cambios sin commit
se identifican por separado; un SHA coincidente no acredita igualdad del código
cuando existen modificaciones locales.

Desde la raíz del repositorio:

```powershell
bun run version:info
bun run version:info --json
```

Estos comandos consultan el estado del repositorio local. Para comparar
manualmente el commit y su fecha:

```powershell
git show -s --format="%H | %cI" HEAD
git status --short
```

El número `b<N>` se incorpora durante CI y pertenece al workflow fuente de este
repositorio. Un commit local todavía sin CI no tiene ese número. El pipeline de
[deployment](../exotic-app-deployment/docs/ci.md) transmite la identidad al build
Docker; las variantes SSH, dominio e IP comparten los mismos metadatos.

## Modelamiento de Procesos

![Modelamiento Proceso](./process_modelling.svg)


## Carga masiva de productos

La interfaz de carga masiva permite subir un archivo Excel con los productos.  
Desde esta versión es posible indicar qué columna corresponde a cada campo mediante un objeto de mapeo.  
Cada índice es **0-based**.

```ts
const formData = new FormData();
formData.append("file", excelFile);
formData.append(
  "mapping",
  new Blob(
    [JSON.stringify({
      descripcion: 0,
      unidadMedida: 1,
      stock: 4,
      productoId: 6,
      iva: 7,
      puntoReorden: 8,
      costoUnitario: 9
    })],
    { type: "application/json" }
  )
);
fetch("/bulk/products", { method: "POST", body: formData });
```

