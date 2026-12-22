/**
 * Salgs- og leveringsbetingelser, der vedlægges bag på hver ordrebekræftelse.
 * Superadministratoren retter teksten under Indstillinger → Dokumenter.
 *
 * Format (samme som produkternes generelle betingelser):
 *   1. Overskrift
 *   1.1. Brødtekst …   (mellemrum eller tabulator efter nummeret)
 * %FIRMANAVN% erstattes med afsenderens firmanavn på dokumentet.
 */
export const STANDARD_SALGSBETINGELSER = `Salgs- og leveringsbetingelser
Gælder for alle leverancer fra %FIRMANAVN%, medmindre andet er skriftligt aftalt.

1. Anvendelse
1.1. Disse betingelser gælder for alle tilbud, ordrebekræftelser og leverancer af licenser, abonnementer og ydelser fra %FIRMANAVN% ("Leverandøren") til kunden ("Kunden").
1.2. Kundens egne indkøbsbetingelser gælder kun, hvis Leverandøren skriftligt har accepteret dem.

2. Aftalens indgåelse
2.1. Aftalen er indgået, når Kunden har accepteret tilbuddet, og Leverandøren har sendt en ordrebekræftelse.
2.2. Ændringer og tillæg til aftalen skal aftales skriftligt.

3. Priser og betaling
3.1. Alle priser er i danske kroner ekskl. moms og andre afgifter, medmindre andet er angivet.
3.2. Abonnementer faktureres forud for den aftalte periode. Engangsydelser faktureres ved levering.
3.3. Betalingsbetingelsen står på ordrebekræftelsen. Ved for sen betaling beregnes rente efter renteloven samt gebyr for rykkere.
3.4. Leverandøren kan regulere priserne på abonnementer med virkning fra næste fornyelse med mindst 30 dages varsel.

4. Levering
4.1. Licenser og adgang leveres elektronisk til den kontaktperson, Kunden har oplyst.
4.2. Leveringen anses for sket, når adgang eller licensnøgler er stillet til rådighed for Kunden.

5. Licenser og brugsret
5.1. Kunden får en ikke-eksklusiv, ikke-overdragelig brugsret til softwaren i den aftalte periode og for det aftalte antal brugere.
5.2. Brugsretten må ikke videresælges, udlejes eller stilles til rådighed for tredjemand uden Leverandørens skriftlige samtykke.
5.3. Alle immaterielle rettigheder til softwaren forbliver hos Leverandøren eller dennes underleverandører.

6. Abonnement, fornyelse og opsigelse
6.1. Abonnementer løber i den aftalte periode og fornyes automatisk med samme periode, medmindre de opsiges skriftligt senest 3 måneder før periodens udløb.
6.2. Tilkøb i en løbende periode faktureres forholdsmæssigt frem til periodens udløb.

7. Ansvar og ansvarsbegrænsning
7.1. Leverandøren er ikke ansvarlig for driftstab, tabt fortjeneste, tab af data eller andre indirekte tab.
7.2. Leverandørens samlede ansvar er begrænset til det beløb, Kunden har betalt for den pågældende ydelse de seneste 12 måneder.

8. Force majeure
8.1. Leverandøren er ikke ansvarlig for forsinkelser eller manglende levering, der skyldes forhold uden for Leverandørens kontrol.

9. Fortrolighed og persondata
9.1. Begge parter behandler fortrolige oplysninger om den anden part fortroligt.
9.2. Behandler Leverandøren personoplysninger på vegne af Kunden, indgås en databehandleraftale.

10. Lovvalg og værneting
10.1. Aftalen er underlagt dansk ret. Tvister afgøres ved Leverandørens hjemting.`;

/** Teksten der skal på dokumentet, eller null hvis betingelserne er slået fra. */
export function salgsbetingelser(s: { salesTerms?: string | null; salesTermsEnabled?: boolean | null } | null, firmanavn: string) {
  if (s && s.salesTermsEnabled === false) return null;
  const tekst = s?.salesTerms?.trim() || STANDARD_SALGSBETINGELSER;
  return tekst.replace(/%FIRMANAVN%/gi, firmanavn);
}
