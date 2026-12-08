// Prueba del buscador con platos de carta: [plato, veredicto esperado para una embarazada NO inmune a la toxoplasmosis].
// Se ejecuta en el navegador con la app cargada: ver tools/LEEME.md.
window.PRUEBA_PLATOS = [
  // Tapas y raciones
  ["patatas bravas", "si"], ["patatas alioli", "si"], ["ensaladilla rusa", "cond"], ["croquetas de jamón", "si"], ["croquetas de cocido", "si"],
  ["tortilla de patatas", "cond"], ["pincho de tortilla", "cond"], ["huevos rotos con jamón", "no"], ["huevos a la flamenca", "no"], ["huevos estrellados", "no"],
  ["revuelto de setas", "cond"], ["pimientos de padrón", "si"], ["berenjenas con miel", "si"], ["boquerones en vinagre", "no"], ["boquerones fritos", "si"],
  ["calamares a la romana", "si"], ["bocadillo de calamares", "si"], ["chopitos", "si"], ["puntillitas", "si"], ["pulpo a la gallega", "si"],
  ["gambas al ajillo", "si"], ["gambas a la plancha", "si"], ["mejillones al vapor", "si"], ["mejillones en escabeche", "si"], ["almejas a la marinera", "si"],
  ["navajas a la plancha", "si"], ["zamburiñas", "si"], ["berberechos", "si"], ["percebes", "si"], ["ostras", "no"],
  ["tabla de ibéricos", "no"], ["jamón ibérico", "no"], ["cecina", "no"], ["cecina con aceite", "no"], ["lomo ibérico", "no"],
  ["chorizo a la sidra", "si"], ["chistorra frita", "si"], ["morcilla de burgos", "cond"], ["tabla de quesos", "cond"], ["queso manchego", "si"],
  ["queso de cabra a la plancha", "cond"], ["torta del casar", "no"], ["cabrales", "no"], ["afuega'l pitu", "no"], ["queso de tetilla", "si"],
  ["salmorejo", "cond"], ["gazpacho", "cond"], ["ajoblanco", "cond"], ["pan con tomate", "si"], ["pan con tomate y jamón", "no"],
  ["tosta de salmón ahumado", "no"], ["tosta de sobrasada", "no"], ["montadito de lomo", "si"], ["serranito", "no"], ["pintxo de anchoa", "cond"],
  ["gilda", "cond"], ["pintxo de txangurro", "si"], ["foie a la plancha", "no"], ["micuit", "no"], ["paté de la casa", "no"],
  ["morteruelo", "no"], ["empanada gallega", "si"], ["empanadillas", "si"], ["oreja a la plancha", "si"], ["torreznos", "si"],
  ["callos", "si"], ["caracoles", "si"], ["mojama", "no"], ["huevos rellenos", "cond"], ["tosta de foie", "no"],
  // Ensaladas
  ["ensalada mixta", "cond"], ["ensalada de la casa", "cond"], ["ensalada césar", "cond"], ["ensalada de burrata", "cond"], ["ensalada de queso de cabra", "cond"],
  ["esqueixada", "no"], ["esgarraet", "no"], ["empedrat", "no"], ["ensalada de pimientos asados", "si"], ["ensalada de ventresca", "cond"],
  ["ensalada de tomate", "cond"], ["escalivada", "si"], ["pipirrana", "cond"], ["remojón", "no"], ["ensalada de aguacate y langostinos", "cond"],
  // Sopas y cuchara
  ["sopa de pescado", "si"], ["caldo gallego", "si"], ["cocido madrileño", "si"], ["fabada", "si"], ["lentejas", "si"],
  ["crema de verduras", "si"], ["vichyssoise", "si"], ["sopa castellana", "cond"], ["marmitako", "si"], ["porrusalda", "si"],
  // Arroces
  ["paella", "si"], ["arroz negro", "si"], ["arroz con bogavante", "si"], ["fideuá", "si"], ["risotto", "si"],
  // Pescados
  ["merluza a la romana", "si"], ["merluza en salsa verde", "si"], ["bacalao al pil pil", "si"], ["bacalao a la vizcaína", "si"], ["kokotxas", "si"],
  ["lubina a la sal", "si"], ["dorada a la espalda", "si"], ["rodaballo al horno", "si"], ["rape a la plancha", "si"], ["emperador a la plancha", "no"],
  ["atún rojo", "no"], ["tataki de atún", "no"], ["atún encebollado", "si"], ["sardinas asadas", "si"], ["espetos", "si"],
  ["cazón en adobo", "no"], ["salmón a la plancha", "si"], ["trucha a la navarra", "si"], ["chipirones en su tinta", "si"], ["sepia a la plancha", "si"],
  ["pulpo a la brasa", "si"], ["carpaccio de bacalao", "no"], ["tartar de atún", "no"], ["ceviche", "no"], ["sashimi", "no"],
  ["nigiri de salmón", "no"], ["sushi de langostino", "si"], ["california roll", "si"], ["poke de salmón", "no"], ["salmón ahumado", "no"],
  // Marisco
  ["mariscada", "si"], ["centollo", "si"], ["nécoras", "si"], ["cigalas", "si"], ["carabineros a la plancha", "si"],
  ["langostinos cocidos", "si"], ["salpicón de marisco", "cond"], ["cóctel de gambas", "cond"],
  // Carnes
  ["chuletón", "cond"], ["entrecot", "cond"], ["solomillo", "cond"], ["secreto ibérico", "cond"], ["presa ibérica", "cond"],
  ["carrillada", "si"], ["rabo de toro", "si"], ["cochinillo", "si"], ["cordero asado", "si"], ["codillo", "si"],
  ["cachopo", "si"], ["flamenquín", "si"], ["san jacobo", "si"], ["escalope milanesa", "si"], ["pollo al ajillo", "si"],
  ["pinchos morunos", "si"], ["hamburguesa", "cond"], ["steak tartar", "no"], ["carpaccio de ternera", "no"], ["vitello tonnato", "cond"],
  ["albóndigas", "si"], ["manitas de cerdo", "si"], ["mollejas", "si"], ["hígado encebollado", "no"], ["jabalí estofado", "no"],
  ["perdiz escabechada", "no"], ["magret de pato", "cond"], ["costillas a la barbacoa", "si"],
  // Huevos
  ["huevos fritos con patatas", "no"], ["huevo poché", "no"], ["tortilla francesa", "si"], ["huevos benedict", "no"], ["shakshuka", "cond"],
  // Cocinas del mundo
  ["pizza margarita", "si"], ["pizza cuatro quesos", "si"], ["carbonara", "cond"], ["lasaña", "si"], ["panna cotta", "si"],
  ["gyozas", "si"], ["ramen", "cond"], ["tempura", "si"], ["edamame", "si"], ["yakitori", "si"], ["mochi", "si"],
  ["kebab", "si"], ["falafel", "si"], ["hummus", "si"], ["tacos", "si"], ["nachos", "si"], ["guacamole", "si"],
  ["tiradito", "no"], ["causa limeña", "cond"], ["lomo saltado", "si"], ["pad thai", "si"], ["curry", "si"],
  ["rollito de primavera", "si"], ["pato pekín", "si"], ["arroz tres delicias", "si"], ["tostada de aguacate", "si"], ["tortitas", "si"],
  // Postres
  ["tarta de queso", "cond"], ["tarta de queso al horno", "si"], ["flan", "si"], ["natillas", "si"], ["arroz con leche", "si"],
  ["crema catalana", "si"], ["torrijas", "si"], ["tiramisú", "cond"], ["coulant", "cond"], ["mousse de chocolate", "cond"],
  ["helado", "si"], ["sorbete de limón", "si"], ["profiteroles", "cond"], ["tarta de santiago", "si"], ["churros con chocolate", "si"],
  ["queso con membrillo", "si"], ["cuajada con miel", "cond"], ["leche frita", "si"],
  // Bebidas
  ["caña", "no"], ["cerveza sin alcohol", "cond"], ["cerveza 0,0", "si"], ["tinto de verano", "no"], ["vermut", "no"],
  ["mosto", "si"], ["café con leche", "cond"], ["descafeinado", "si"], ["zumo de naranja natural", "si"], ["horchata", "cond"],
  ["granizado de limón", "si"], ["té verde", "cond"], ["agua con gas", "si"], ["sangría", "no"], ["clara", "no"], ["kombucha", "cond"],
];
