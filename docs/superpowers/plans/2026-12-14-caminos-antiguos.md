# Caminos antiguos en el mapa grande

El recorrido ayuda a estimar la duración de un viaje. Un camino de la época romana puede ser posterior a los
hechos del relato. Por eso cada tramo que sigue la red indica la época, y avisa si parte del camino es incierta.

## Reparto del trabajo

1. El encargado del formato 3 incorporó la red, la búsqueda de caminos y el dibujo de fondo en
   [tc-study #116](https://github.com/unfoldingWord/tc-study/pull/116). El encargado de los paquetes publica
   cada catálogo de idioma con la revisión de `common` que le corresponde.
2. Servos usa esa versión a través de `bt-synergy.ref`. Si la carpeta compartida sigue en una versión anterior,
   se puede apuntar `SERVOS_BT_SYNERGY` a una copia preparada en el commit indicado.
3. Al instalar o actualizar, Servos descarga el complemento opcional `roads` versión 1 hasta 2 MiB inclusive.
   La hoja lo lee del dispositivo. También puede llegar en un archivo transferido. Sin él se conserva el
   recorrido anterior y no se pide conexión para buscar caminos.

## Cómo leer el recorrido

- La red aparece en el mapa grande. La línea continua de color sigue el camino elegido e incluye los accesos
  desde las paradas. La línea discontinua de ese color indica una estimación en línea recta.
- Cada tramo une paradas consecutivas. Una región, una masa de agua o un lugar sin punto o fuera del mapa
  interrumpe el cálculo por caminos. Se conserva el encuadre al quitar paradas o borrar el recorrido.
- Los días a pie y a caballo tienen en cuenta las distancias dentro y fuera de la red. Cuando se usa un camino,
  el total se calcula sobre esas distancias acumuladas y se redondea una sola vez. Puede diferir de la suma de
  los días redondeados de cada tramo. La alternativa en barco entre puertos sigue en línea recta y queda fuera
  del total.

La red procede de [Itiner-e 1.3](https://doi.org/10.5281/zenodo.17122148), de Brughmans, Pažout, de Soto y
Bjerregaard Vahlstrup, bajo [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). El formato 3 recorta y
simplifica los trazados.

## Comprobación

Con el catálogo inglés de staging, el complemento de 68.341 bytes dio 6.456 segmentos. Se comprobó el dibujo
de Jerusalén, Jericó y Damasco a 375 px en español, portugués e inglés con los temas claro, oscuro y sol.
En una instalación limpia del 14 de diciembre, `es-419` pedía `common` 8 y staging ofrecía la revisión 9.
Queda repetir la instalación en español cuando coincidan los catálogos.
