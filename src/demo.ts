import { fresh } from "./model";
export function demo() {
  const q = fresh();
  q.title = "Fredagsmix";
  q.author = "Glimt";
  q.description = "25 spørgsmål til en hyggelig dyst.";
  [
    "Verden|Hvad hedder Sveriges hovedstad?|Stockholm|I hvilket land ligger Napoli?|Italien|Hvilket hav ligger mellem Europa og Afrika?|Middelhavet|Hvilket land har et ahornblad på flaget?|Canada|Hvad hedder New Zealands hovedstad?|Wellington",
    "Dyreliv|Hvilket dyr siger mæh og giver uld?|Får|Hvor mange ben har en edderkop?|8|Hvad kaldes en ung frø med hale og gæller?|Haletudse|Hvad er verdens største nulevende dyr?|Blåhvalen|Hvilket australsk pattedyr har andenæb og lægger æg?|Næbdyret",
    "Køkkenet|Hvilken frugt tørrer man til rosiner?|Vindruer|Hvad er hovedingrediensen i guacamole?|Avocado|Hvilken nød bruges typisk i marcipan?|Mandel|Hvilken bælgfrugt er basen i klassisk hummus?|Kikært|Hvilken blomst giver os safran?|Safrankrokus",
    "Tal & tid|Hvor mange minutter er et kvarter?|15|Hvad er 9 gange 7?|63|Hvor mange dage har et skudår?|366|Hvad er 15 procent af 200?|30|Hvilket tal står XLIV for?|44",
    "Universet|Hvilken stjerne er nærmest Jorden?|Solen|Hvilken planet kaldes den røde planet?|Mars|Hvad hedder vores galakse?|Mælkevejen|Hvilken planet er størst i Solsystemet?|Jupiter|Hvilken planet har månerne Titan og Enceladus?|Saturn",
  ].forEach((line, i) => {
    const [name, ...parts] = line.split("|"),
      c = q.categories[i];
    c.name = name;
    c.cells.forEach((f, j) => {
      f.question.text = parts[j * 2];
      f.answer.text = parts[j * 2 + 1];
    });
  });
  return q;
}
