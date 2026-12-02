// Dividing Fractions: problems stored blank, each with its full solution. Mixed practice draws them.
export default [
  {
    id: "t18-k1-p01",
    topic: "dividing-fractions",
    kind: "t18-k1",
    calc: "no",
    prompt: "Compute $\\frac{14}{27}\\div\\,\\frac{7}{9}$.",
    answer: "2/3",
    form: "Answer as a fraction in lowest terms, or equivalent.",
    solution: [
      "Compute $\\frac{14}{27}\\div\\,\\frac{7}{9}$.",
      "The quotient $\\frac{14}{27}\\div\\,\\frac{7}{9}$ is, by definition, the fraction $C$ so that $\\frac{14}{27}=C\\times\\,\\frac{7}{9}$.",
      "$C=\\frac{14}{27}\\times\\,\\frac{9}{7}$, by the lemma on the unique factor.",
      "$C\\times\\,\\frac{7}{9}=\\left(\\frac{14}{27}\\times\\,\\frac{9}{7}\\right)\\times\\,\\frac{7}{9}=\\frac{14}{27}\\times\\,\\left(\\frac{9}{7}\\times\\,\\frac{7}{9}\\right)=\\frac{14}{27}$, by the associative law of multiplication, and $\\frac{9}{7}\\times\\,\\frac{7}{9}=1$.",
      "$C=\\frac{14}{27}\\times\\,\\frac{9}{7}=\\frac{14\\times\\,9}{27\\times\\,7}=\\frac{126}{189}$, by the product formula.",
      "The numerator and the denominator of $\\frac{126}{189}$ have the common divisor $63$, so $\\frac{126}{189}=\\frac{2}{3}$.",
      "$\\frac{2}{3}$."
    ]
  },
  {
    id: "t18-k1-p02",
    topic: "dividing-fractions",
    kind: "t18-k1",
    calc: "no",
    prompt: "Compute $4\\frac{8}{15}\\div\\,\\frac{4}{5}$.",
    answer: "5 2/3",
    form: "Answer as a mixed number in lowest terms, or equivalent.",
    solution: [
      "Compute $4\\frac{8}{15}\\div\\,\\frac{4}{5}$.",
      "Write the mixed number as an improper fraction: $4\\frac{8}{15}=\\frac{68}{15}$.",
      "The quotient $\\frac{68}{15}\\div\\,\\frac{4}{5}$ is, by definition, the fraction $C$ so that $\\frac{68}{15}=C\\times\\,\\frac{4}{5}$.",
      "$C=\\frac{68}{15}\\times\\,\\frac{5}{4}$, by the lemma on the unique factor.",
      "$C\\times\\,\\frac{4}{5}=\\left(\\frac{68}{15}\\times\\,\\frac{5}{4}\\right)\\times\\,\\frac{4}{5}=\\frac{68}{15}\\times\\,\\left(\\frac{5}{4}\\times\\,\\frac{4}{5}\\right)=\\frac{68}{15}$, by the associative law of multiplication, and $\\frac{5}{4}\\times\\,\\frac{4}{5}=1$.",
      "$C=\\frac{68}{15}\\times\\,\\frac{5}{4}=\\frac{68\\times\\,5}{15\\times\\,4}=\\frac{340}{60}$, by the product formula.",
      "The numerator and the denominator of $\\frac{340}{60}$ have the common divisor $20$, so $\\frac{340}{60}=\\frac{17}{3}$.",
      "Write the improper fraction as a mixed number: $\\frac{17}{3}=5\\,\\frac{2}{3}$.",
      "$5\\,\\frac{2}{3}$."
    ]
  },
  {
    id: "t18-k1-p03",
    topic: "dividing-fractions",
    kind: "t18-k1",
    calc: "no",
    prompt: "Find the number of whole pieces, each $2\\frac{1}{8}$ metres long, cut from a rod $15\\frac{5}{7}$ metres long.",
    answer: "7",
    form: "Answer as a whole number.",
    solution: [
      "Find the number of whole pieces, each $2\\frac{1}{8}$ metres long, cut from a rod $15\\frac{5}{7}$ metres long.",
      "Let $A$ be the number of pieces, counting a partial piece. Then $15\\frac{5}{7}=A\\times\\,2\\frac{1}{8}$, because the rod's length is $A$ copies of the piece length.",
      "Write each mixed number as an improper fraction: $15\\frac{5}{7}=\\frac{110}{7}$ and $2\\frac{1}{8}=\\frac{17}{8}$.",
      "$A=\\frac{110}{7}\\div\\,\\frac{17}{8}=\\frac{110}{7}\\times\\,\\frac{8}{17}=\\frac{880}{119}$, by the definition of fraction division, then invert-and-multiply.",
      "Write the improper fraction as a mixed number: $\\frac{880}{119}=7\\,\\frac{47}{119}$.",
      "The number of whole pieces is the integer part of this quotient, since a partial piece is not a whole piece.",
      "$7$."
    ]
  },
  {
    id: "t18-k1-p04",
    topic: "dividing-fractions",
    kind: "t18-k1",
    calc: "no",
    prompt: "Find how long it takes a train to go 180 miles. The train runs at constant speed and takes $2\\frac{1}{3}$ hours to go 125 miles.",
    answer: "3 9/25",
    form: "Answer as a mixed number in lowest terms, or equivalent.",
    solution: [
      "Find how long it takes a train to go 180 miles. The train runs at constant speed and takes $2\\frac{1}{3}$ hours to go 125 miles.",
      "Let $t$ be the time, in hours, to go 180 miles. Because the speed is constant, $\\frac{180}{t}=\\frac{125}{2\\frac{1}{3}}$.",
      "$2\\frac{1}{3}=\\frac{7}{3}$, so $\\frac{125}{2\\frac{1}{3}}=\\frac{125\\times\\,3}{7}=\\frac{375}{7}$.",
      "By the definition of division, $\\frac{180}{t}=\\frac{375}{7}$ is equivalent to $180=t\\times\\,\\frac{375}{7}$, so $t=180\\div\\,\\frac{375}{7}$.",
      "$t=180\\times\\,\\frac{7}{375}=\\frac{1\\,260}{375}=\\frac{84}{25}$, by invert-and-multiply.",
      "Write the improper fraction as a mixed number: $\\frac{84}{25}=3\\,\\frac{9}{25}$.",
      "$3\\,\\frac{9}{25}$."
    ]
  },
  {
    id: "t18-k1-p05",
    topic: "dividing-fractions",
    kind: "t18-k1",
    calc: "no",
    prompt: "Find how many $\\frac{5}{13}$'s there are in $8\\frac{3}{7}$.",
    answer: "21 32/35",
    form: "Answer as a mixed number in lowest terms, or equivalent.",
    solution: [
      "Find how many $\\frac{5}{13}$'s there are in $8\\frac{3}{7}$.",
      "The number of $\\frac{5}{13}$'s in $8\\frac{3}{7}$ is $8\\frac{3}{7}\\div\\,\\frac{5}{13}$, by the definition of fraction division.",
      "Write the mixed number as an improper fraction: $8\\frac{3}{7}=\\frac{59}{7}$.",
      "$\\frac{59}{7}\\div\\,\\frac{5}{13}=\\frac{59}{7}\\times\\,\\frac{13}{5}=\\frac{767}{35}$, by invert-and-multiply, then the product formula.",
      "Write the improper fraction as a mixed number: $\\frac{767}{35}=21\\,\\frac{32}{35}$.",
      "$21\\,\\frac{32}{35}$."
    ]
  },
  {
    id: "t18-k1-p06",
    topic: "dividing-fractions",
    kind: "t18-k1",
    calc: "no",
    prompt: "Find how many blocks of 11 minutes there are in $7\\frac{1}{2}$ hours, first in minutes and then in hours. Confirm that the two computations agree.",
    answer: "40 10/11",
    form: "Answer as a mixed number in lowest terms, or equivalent.",
    solution: [
      "Find how many blocks of 11 minutes there are in $7\\frac{1}{2}$ hours, first in minutes and then in hours. Confirm that the two computations agree.",
      "In minutes: $7\\frac{1}{2}$ hours is 450 minutes, and $450\\div\\,11=\\frac{450}{11}=40\\,\\frac{10}{11}$ blocks of 11 minutes.",
      "In hours: 11 minutes is $\\frac{11}{60}$ hours, and $7\\frac{1}{2}\\div\\,\\frac{11}{60}=\\frac{15}{2}\\times\\,\\frac{60}{11}=\\frac{900}{22}=\\frac{450}{11}$ blocks.",
      "Both computations reduce to $\\frac{450}{11}$ blocks.",
      "$40\\,\\frac{10}{11}$."
    ]
  },
  {
    id: "t18-k1-p07",
    topic: "dividing-fractions",
    kind: "t18-k1",
    calc: "no",
    prompt: "Find the average speed, in mph, of a walker who covers $15\\frac{2}{3}$ miles in $5\\frac{1}{2}$ hours.",
    answer: "2 28/33",
    form: "Answer as a mixed number in lowest terms, or equivalent.",
    solution: [
      "Find the average speed, in mph, of a walker who covers $15\\frac{2}{3}$ miles in $5\\frac{1}{2}$ hours.",
      "By the definition of average speed, the average speed is $15\\frac{2}{3}\\div\\,5\\frac{1}{2}$.",
      "Write each mixed number as an improper fraction: $15\\frac{2}{3}=\\frac{47}{3}$ and $5\\frac{1}{2}=\\frac{11}{2}$.",
      "$\\frac{47}{3}\\div\\,\\frac{11}{2}=\\frac{47}{3}\\times\\,\\frac{2}{11}=\\frac{94}{33}$, by invert-and-multiply.",
      "Write the improper fraction as a mixed number: $\\frac{94}{33}=2\\,\\frac{28}{33}$.",
      "$2\\,\\frac{28}{33}$."
    ]
  },
  {
    id: "t18-k1-p08",
    topic: "dividing-fractions",
    kind: "t18-k1",
    calc: "no",
    prompt: "Find the fraction $q$ so that $28\\frac{1}{2}=q\\times\\,5\\frac{3}{4}$.",
    answer: "4 22/23",
    form: "Answer as a mixed number in lowest terms, or equivalent.",
    solution: [
      "Find the fraction $q$ so that $28\\frac{1}{2}=q\\times\\,5\\frac{3}{4}$.",
      "By the definition of fraction division, $q=28\\frac{1}{2}\\div\\,5\\frac{3}{4}$.",
      "Write each mixed number as an improper fraction: $28\\frac{1}{2}=\\frac{57}{2}$ and $5\\frac{3}{4}=\\frac{23}{4}$.",
      "$\\frac{57}{2}\\div\\,\\frac{23}{4}=\\frac{57}{2}\\times\\,\\frac{4}{23}=\\frac{228}{46}$, by invert-and-multiply.",
      "The numerator and the denominator of $\\frac{228}{46}$ have the common divisor $2$, so $\\frac{228}{46}=\\frac{114}{23}$.",
      "Write the improper fraction as a mixed number: $\\frac{114}{23}=4\\,\\frac{22}{23}$.",
      "$4\\,\\frac{22}{23}$."
    ]
  },
  {
    id: "t18-k1-p09",
    topic: "dividing-fractions",
    kind: "t18-k1",
    calc: "no",
    prompt: "Find the fraction $q$ so that $218\\frac{1}{7}=q\\times\\,20\\frac{1}{2}$.",
    answer: "10 184/287",
    form: "Answer as a mixed number in lowest terms, or equivalent.",
    solution: [
      "Find the fraction $q$ so that $218\\frac{1}{7}=q\\times\\,20\\frac{1}{2}$.",
      "By the definition of fraction division, $q=218\\frac{1}{7}\\div\\,20\\frac{1}{2}$.",
      "Write each mixed number as an improper fraction: $218\\frac{1}{7}=\\frac{1\\,527}{7}$ and $20\\frac{1}{2}=\\frac{41}{2}$.",
      "$\\frac{1\\,527}{7}\\div\\,\\frac{41}{2}=\\frac{1\\,527}{7}\\times\\,\\frac{2}{41}=\\frac{3\\,054}{287}$, by invert-and-multiply.",
      "Write the improper fraction as a mixed number: $\\frac{3\\,054}{287}=10\\,\\frac{184}{287}$.",
      "$10\\,\\frac{184}{287}$."
    ]
  },
  {
    id: "t18-k1-p10",
    topic: "dividing-fractions",
    kind: "t18-k1",
    calc: "no",
    prompt: "Find the number of teaspoons of a chemical needed to dechlorinate 43 gallons. Each tablespoon dechlorinates the same number of gallons, and 2 tablespoons dechlorinate 120 gallons. A tablespoon is 3 teaspoons.",
    answer: "2 3/20",
    form: "Answer as a mixed number in lowest terms, or equivalent.",
    solution: [
      "Find the number of teaspoons of a chemical needed to dechlorinate 43 gallons. Each tablespoon dechlorinates the same number of gallons, and 2 tablespoons dechlorinate 120 gallons. A tablespoon is 3 teaspoons.",
      "Each tablespoon dechlorinates $120\\div\\,2=60$ gallons.",
      "The number of tablespoons needed for 43 gallons is $43\\div\\,60=\\frac{43}{60}$.",
      "Each tablespoon is 3 teaspoons, so $\\frac{43}{60}\\times\\,3=\\frac{129}{60}=\\frac{43}{20}$ teaspoons, by the product formula.",
      "Write the improper fraction as a mixed number: $\\frac{43}{20}=2\\,\\frac{3}{20}$.",
      "$2\\,\\frac{3}{20}$."
    ]
  },
  {
    id: "t18-k1-p11",
    topic: "dividing-fractions",
    kind: "t18-k1",
    calc: "no",
    prompt: "Find how many miles Shawna now drives to work. She used to drive $\\frac{2}{3}$ hour at a constant speed. She now drives 12 miles more than before, in $\\frac{5}{6}$ hour at the same speed.",
    answer: "60",
    form: "Answer as a whole number.",
    solution: [
      "Find how many miles Shawna now drives to work. She used to drive $\\frac{2}{3}$ hour at a constant speed. She now drives 12 miles more than before, in $\\frac{5}{6}$ hour at the same speed.",
      "Let $s$ be Shawna's constant speed, in miles per hour.",
      "The extra distance is $s\\times\\,\\frac{5}{6}-s\\times\\,\\frac{2}{3}=s\\times\\,\\left(\\frac{5}{6}-\\frac{2}{3}\\right)=s\\times\\,\\frac{1}{6}$, by the distributive law.",
      "$s\\times\\,\\frac{1}{6}=12$, so $s=12\\div\\,\\frac{1}{6}=72$ mph, by the definition of fraction division.",
      "The new distance is $72\\times\\,\\frac{5}{6}=60$ miles, by the product formula.",
      "$60$."
    ]
  },
  {
    id: "t18-k1-p12",
    topic: "dividing-fractions",
    kind: "t18-k1",
    calc: "no",
    prompt: "Find the average speed, in mph, for Sam's round trip between two towns 73 miles apart. He drives from Town A to Town B at a constant 60 mph and returns at a constant 70 mph.",
    answer: "64 8/13",
    form: "Answer as a mixed number in lowest terms, or equivalent.",
    solution: [
      "Find the average speed, in mph, for Sam's round trip between two towns 73 miles apart. He drives from Town A to Town B at a constant 60 mph and returns at a constant 70 mph.",
      "The time going is $\\frac{73}{60}$ hours, and the time returning is $\\frac{73}{70}$ hours, by the definition of average speed.",
      "The total distance is $2\\times\\,73=146$ miles, and the total time is $\\frac{73}{60}+\\frac{73}{70}$ hours.",
      "The total time equals $\\frac{73}{60}+\\frac{73}{70}=73\\times\\,\\left(\\frac{1}{60}+\\frac{1}{70}\\right)=73\\times\\,\\frac{13}{420}=\\frac{949}{420}$ hours, by the distributive law.",
      "The average speed is $146\\div\\,\\frac{949}{420}=146\\times\\,\\frac{420}{949}=\\frac{61\\,320}{949}$ mph, by the definition of average speed and invert-and-multiply.",
      "The numerator and the denominator of $\\frac{61\\,320}{949}$ have the common divisor $73$, so $\\frac{61\\,320}{949}=\\frac{840}{13}$.",
      "Write the improper fraction as a mixed number: $\\frac{840}{13}=64\\,\\frac{8}{13}$.",
      "$64\\,\\frac{8}{13}$."
    ]
  },
  {
    id: "t18-k2-p01",
    topic: "dividing-fractions",
    kind: "t18-k2",
    calc: "no",
    prompt: "Compute the decimal equal to $\\frac{3}{40}$.",
    answer: "0.075",
    form: "Answer as a finite decimal.",
    solution: [
      "Compute the decimal equal to $\\frac{3}{40}$.",
      "$40=2^3\\times\\,5$, so choose $k=3$.",
      "Scale the numerator by $10^k$, then divide by the denominator: $3\\times\\,10^3\\div\\,40=75$.",
      "$0.075$."
    ]
  },
  {
    id: "t18-k2-p02",
    topic: "dividing-fractions",
    kind: "t18-k2",
    calc: "no",
    prompt: "Compute the decimal equal to $\\frac{11}{250}$.",
    answer: "0.044",
    form: "Answer as a finite decimal.",
    solution: [
      "Compute the decimal equal to $\\frac{11}{250}$.",
      "$250=2\\times\\,5^3$, so choose $k=3$.",
      "Scale the numerator by $10^k$, then divide by the denominator: $11\\times\\,10^3\\div\\,250=44$.",
      "$0.044$."
    ]
  },
  {
    id: "t18-k2-p03",
    topic: "dividing-fractions",
    kind: "t18-k2",
    calc: "no",
    prompt: "Compute the decimal equal to $\\frac{9}{64}$.",
    answer: "0.140625",
    form: "Answer as a finite decimal.",
    solution: [
      "Compute the decimal equal to $\\frac{9}{64}$.",
      "$64=2^6$, so choose $k=6$.",
      "Scale the numerator by $10^k$, then divide by the denominator: $9\\times\\,10^6\\div\\,64=140\\,625$.",
      "$0.140\\,625$."
    ]
  },
  {
    id: "t18-k2-p04",
    topic: "dividing-fractions",
    kind: "t18-k2",
    calc: "no",
    prompt: "Compute the decimal equal to $\\frac{1}{8}$.",
    answer: "0.125",
    form: "Answer as a finite decimal.",
    solution: [
      "Compute the decimal equal to $\\frac{1}{8}$.",
      "$8=2^3$, so choose $k=3$.",
      "Scale the numerator by $10^k$, then divide by the denominator: $1\\times\\,10^3\\div\\,8=125$.",
      "$0.125$."
    ]
  },
  {
    id: "t18-k2-p05",
    topic: "dividing-fractions",
    kind: "t18-k2",
    calc: "no",
    prompt: "Compute the decimal equal to $\\frac{3}{16}$.",
    answer: "0.1875",
    form: "Answer as a finite decimal.",
    solution: [
      "Compute the decimal equal to $\\frac{3}{16}$.",
      "$16=2^4$, so choose $k=4$.",
      "Scale the numerator by $10^k$, then divide by the denominator: $3\\times\\,10^4\\div\\,16=1\\,875$.",
      "$0.187\\,5$."
    ]
  },
  {
    id: "t18-k2-p06",
    topic: "dividing-fractions",
    kind: "t18-k2",
    calc: "no",
    prompt: "Compute the decimal equal to $\\frac{1}{20}$.",
    answer: "0.05",
    form: "Answer as a finite decimal.",
    solution: [
      "Compute the decimal equal to $\\frac{1}{20}$.",
      "$20=2^2\\times\\,5$, so choose $k=2$.",
      "Scale the numerator by $10^k$, then divide by the denominator: $1\\times\\,10^2\\div\\,20=5$.",
      "$0.05$."
    ]
  },
  {
    id: "t18-k2-p07",
    topic: "dividing-fractions",
    kind: "t18-k2",
    calc: "no",
    prompt: "Compute the decimal equal to $\\frac{7}{50}$.",
    answer: "0.14",
    form: "Answer as a finite decimal.",
    solution: [
      "Compute the decimal equal to $\\frac{7}{50}$.",
      "$50=2\\times\\,5^2$, so choose $k=2$.",
      "Scale the numerator by $10^k$, then divide by the denominator: $7\\times\\,10^2\\div\\,50=14$.",
      "$0.14$."
    ]
  },
  {
    id: "t18-k2-p08",
    topic: "dividing-fractions",
    kind: "t18-k2",
    calc: "no",
    prompt: "Compute the decimal equal to $\\frac{13}{40}$.",
    answer: "0.325",
    form: "Answer as a finite decimal.",
    solution: [
      "Compute the decimal equal to $\\frac{13}{40}$.",
      "$40=2^3\\times\\,5$, so choose $k=3$.",
      "Scale the numerator by $10^k$, then divide by the denominator: $13\\times\\,10^3\\div\\,40=325$.",
      "$0.325$."
    ]
  },
  {
    id: "t18-k2-p09",
    topic: "dividing-fractions",
    kind: "t18-k2",
    calc: "no",
    prompt: "Compute the decimal equal to $\\frac{1}{125}$.",
    answer: "0.008",
    form: "Answer as a finite decimal.",
    solution: [
      "Compute the decimal equal to $\\frac{1}{125}$.",
      "$125=5^3$, so choose $k=3$.",
      "Scale the numerator by $10^k$, then divide by the denominator: $1\\times\\,10^3\\div\\,125=8$.",
      "$0.008$."
    ]
  },
  {
    id: "t18-k2-p10",
    topic: "dividing-fractions",
    kind: "t18-k2",
    calc: "no",
    prompt: "Compute the decimal equal to $\\frac{9}{200}$.",
    answer: "0.045",
    form: "Answer as a finite decimal.",
    solution: [
      "Compute the decimal equal to $\\frac{9}{200}$.",
      "$200=2^3\\times\\,5^2$, so choose $k=3$.",
      "Scale the numerator by $10^k$, then divide by the denominator: $9\\times\\,10^3\\div\\,200=45$.",
      "$0.045$."
    ]
  },
  {
    id: "t18-k2-p11",
    topic: "dividing-fractions",
    kind: "t18-k2",
    calc: "no",
    prompt: "Compute the decimal equal to $\\frac{21}{80}$.",
    answer: "0.2625",
    form: "Answer as a finite decimal.",
    solution: [
      "Compute the decimal equal to $\\frac{21}{80}$.",
      "$80=2^4\\times\\,5$, so choose $k=4$.",
      "Scale the numerator by $10^k$, then divide by the denominator: $21\\times\\,10^4\\div\\,80=2\\,625$.",
      "$0.262\\,5$."
    ]
  },
  {
    id: "t18-k2-p12",
    topic: "dividing-fractions",
    kind: "t18-k2",
    calc: "no",
    prompt: "Compute the decimal equal to $\\frac{3}{25}$.",
    answer: "0.12",
    form: "Answer as a finite decimal.",
    solution: [
      "Compute the decimal equal to $\\frac{3}{25}$.",
      "$25=5^2$, so choose $k=2$.",
      "Scale the numerator by $10^k$, then divide by the denominator: $3\\times\\,10^2\\div\\,25=12$.",
      "$0.12$."
    ]
  },
  {
    id: "t18-k3-p01",
    topic: "dividing-fractions",
    kind: "t18-k3",
    calc: "no",
    prompt: "Find the 6-digit decimal expansion of $\\frac{1}{7}$.",
    answer: "0.142857",
    form: "Answer as a finite decimal.",
    solution: [
      "Find the 6-digit decimal expansion of $\\frac{1}{7}$.",
      "Scale the numerator by $10^6$: $1\\times\\,10^6=1\\,000\\,000$.",
      "Divide $1\\,000\\,000$ by 7 with remainder: $1\\,000\\,000=(142\\,857\\times\\,7)+1$.",
      "$0.142\\,857$."
    ]
  },
  {
    id: "t18-k3-p02",
    topic: "dividing-fractions",
    kind: "t18-k3",
    calc: "no",
    prompt: "Find the 3-digit decimal expansion of $\\frac{2}{3}$.",
    answer: "0.666",
    form: "Answer as a finite decimal.",
    solution: [
      "Find the 3-digit decimal expansion of $\\frac{2}{3}$.",
      "Scale the numerator by $10^3$: $2\\times\\,10^3=2\\,000$.",
      "Divide $2\\,000$ by 3 with remainder: $2\\,000=(666\\times\\,3)+2$.",
      "$0.666$."
    ]
  },
  {
    id: "t18-k3-p03",
    topic: "dividing-fractions",
    kind: "t18-k3",
    calc: "no",
    prompt: "Find the 4-digit decimal expansion of $\\frac{4}{9}$.",
    answer: "0.4444",
    form: "Answer as a finite decimal.",
    solution: [
      "Find the 4-digit decimal expansion of $\\frac{4}{9}$.",
      "Scale the numerator by $10^4$: $4\\times\\,10^4=40\\,000$.",
      "Divide $40\\,000$ by 9 with remainder: $40\\,000=(4\\,444\\times\\,9)+4$.",
      "$0.444\\,4$."
    ]
  },
  {
    id: "t18-k3-p04",
    topic: "dividing-fractions",
    kind: "t18-k3",
    calc: "no",
    prompt: "Find the 3-digit decimal expansion of $\\frac{5}{9}$.",
    answer: "0.555",
    form: "Answer as a finite decimal.",
    solution: [
      "Find the 3-digit decimal expansion of $\\frac{5}{9}$.",
      "Scale the numerator by $10^3$: $5\\times\\,10^3=5\\,000$.",
      "Divide $5\\,000$ by 9 with remainder: $5\\,000=(555\\times\\,9)+5$.",
      "$0.555$."
    ]
  },
  {
    id: "t18-k3-p05",
    topic: "dividing-fractions",
    kind: "t18-k3",
    calc: "no",
    prompt: "Find the 4-digit decimal expansion of $\\frac{1}{12}$.",
    answer: "0.0833",
    form: "Answer as a finite decimal.",
    solution: [
      "Find the 4-digit decimal expansion of $\\frac{1}{12}$.",
      "Scale the numerator by $10^4$: $1\\times\\,10^4=10\\,000$.",
      "Divide $10\\,000$ by 12 with remainder: $10\\,000=(833\\times\\,12)+4$.",
      "$0.083\\,3$."
    ]
  },
  {
    id: "t18-k3-p06",
    topic: "dividing-fractions",
    kind: "t18-k3",
    calc: "no",
    prompt: "Find the 4-digit decimal expansion of $\\frac{8}{13}$.",
    answer: "0.6153",
    form: "Answer as a finite decimal.",
    solution: [
      "Find the 4-digit decimal expansion of $\\frac{8}{13}$.",
      "Scale the numerator by $10^4$: $8\\times\\,10^4=80\\,000$.",
      "Divide $80\\,000$ by 13 with remainder: $80\\,000=(6\\,153\\times\\,13)+11$.",
      "$0.615\\,3$."
    ]
  },
  {
    id: "t18-k3-p07",
    topic: "dividing-fractions",
    kind: "t18-k3",
    calc: "no",
    prompt: "Find the 6-digit decimal expansion of $\\frac{1}{11}$.",
    answer: "0.090909",
    form: "Answer as a finite decimal.",
    solution: [
      "Find the 6-digit decimal expansion of $\\frac{1}{11}$.",
      "Scale the numerator by $10^6$: $1\\times\\,10^6=1\\,000\\,000$.",
      "Divide $1\\,000\\,000$ by 11 with remainder: $1\\,000\\,000=(90\\,909\\times\\,11)+1$.",
      "$0.090\\,909$."
    ]
  },
  {
    id: "t18-k3-p08",
    topic: "dividing-fractions",
    kind: "t18-k3",
    calc: "no",
    prompt: "Find the 7-digit decimal expansion of $\\frac{3}{7}$.",
    answer: "0.4285714",
    form: "Answer as a finite decimal.",
    solution: [
      "Find the 7-digit decimal expansion of $\\frac{3}{7}$.",
      "Scale the numerator by $10^7$: $3\\times\\,10^7=30\\,000\\,000$.",
      "Divide $30\\,000\\,000$ by 7 with remainder: $30\\,000\\,000=(4\\,285\\,714\\times\\,7)+2$.",
      "$0.428\\,571\\,4$."
    ]
  },
  {
    id: "t18-k3-p09",
    topic: "dividing-fractions",
    kind: "t18-k3",
    calc: "no",
    prompt: "Find the 5-digit decimal expansion of $\\frac{4}{7}$.",
    answer: "0.57142",
    form: "Answer as a finite decimal.",
    solution: [
      "Find the 5-digit decimal expansion of $\\frac{4}{7}$.",
      "Scale the numerator by $10^5$: $4\\times\\,10^5=400\\,000$.",
      "Divide $400\\,000$ by 7 with remainder: $400\\,000=(57\\,142\\times\\,7)+6$.",
      "$0.571\\,42$."
    ]
  },
  {
    id: "t18-k1-p13",
    topic: "dividing-fractions",
    kind: "t18-k1",
    calc: "no",
    prompt: "Compute $\\dfrac{1}{\\frac{1}{2}\\left(\\frac{1}{3}+\\frac{1}{4}\\right)}$.",
    answer: "3 3/7",
    form: "Answer as a mixed number in lowest terms, or equivalent.",
    solution: [
      "Compute $\\dfrac{1}{\\frac{1}{2}\\left(\\frac{1}{3}+\\frac{1}{4}\\right)}$.",
      "$\\frac{1}{3}+\\frac{1}{4}=\\frac{7}{12}$, so $\\frac{1}{2}\\times\\,\\left(\\frac{1}{3}+\\frac{1}{4}\\right)=\\frac{7}{24}$.",
      "$1\\div\\,\\frac{7}{24}=\\frac{24}{7}$, by the definition of fraction division and invert-and-multiply.",
      "Write the improper fraction as a mixed number: $\\frac{24}{7}=3\\,\\frac{3}{7}$.",
      "$3\\,\\frac{3}{7}$."
    ]
  },
  {
    id: "t18-k3-p11",
    topic: "dividing-fractions",
    kind: "t18-k3",
    calc: "no",
    prompt: "Find the 6-digit decimal expansion of $\\frac{5}{7}$.",
    answer: "0.714285",
    form: "Answer as a finite decimal.",
    solution: [
      "Find the 6-digit decimal expansion of $\\frac{5}{7}$.",
      "Scale the numerator by $10^6$: $5\\times\\,10^6=5\\,000\\,000$.",
      "Divide $5\\,000\\,000$ by 7 with remainder: $5\\,000\\,000=(714\\,285\\times\\,7)+5$.",
      "$0.714\\,285$."
    ]
  },
  {
    id: "t18-k3-p13",
    topic: "dividing-fractions",
    kind: "t18-k3",
    calc: "no",
    prompt: "Find the 5-digit decimal expansion of $\\frac{3}{11}$.",
    answer: "0.27272",
    form: "Answer as a finite decimal.",
    solution: [
      "Find the 5-digit decimal expansion of $\\frac{3}{11}$.",
      "Scale the numerator by $10^5$: $3\\times\\,10^5=300\\,000$.",
      "Divide $300\\,000$ by 11 with remainder: $300\\,000=(27\\,272\\times\\,11)+8$.",
      "$0.272\\,72$."
    ]
  },
  {
    id: "t18-k3-p14",
    topic: "dividing-fractions",
    kind: "t18-k3",
    calc: "no",
    prompt: "Find the 6-digit decimal expansion of $\\frac{5}{13}$.",
    answer: "0.384615",
    form: "Answer as a finite decimal.",
    solution: [
      "Find the 6-digit decimal expansion of $\\frac{5}{13}$.",
      "Scale the numerator by $10^6$: $5\\times\\,10^6=5\\,000\\,000$.",
      "Divide $5\\,000\\,000$ by 13 with remainder: $5\\,000\\,000=(384\\,615\\times\\,13)+5$.",
      "$0.384\\,615$."
    ]
  },
  {
    "id": "t18-k4-p01",
    "topic": "dividing-fractions",
    "kind": "t18-k4",
    "calc": "no",
    "prompt": "Place $\\frac{15}{4}$.",
    "answer": "15/4",
    "form": "Answer as a mark on the line, or as a decimal to one place.",
    "solution": [
      "Place $\\frac{15}{4}$.",
      "$15=3\\times 4+3$, so $\\frac{15}{4}=3+\\frac{3}{4}$.",
      "The mark lies between 3 and 4, $\\frac{3}{4}$ of the way from 3 to 4.",
      "$\\frac{3}{4}=\\frac{3\\times 25}{4\\times 25}=\\frac{75}{100}=0.75$.",
      {
        "step": "$3.75$.",
        "figure": {
          "file": "place:check:15/4",
          "alt": "Number line from 0 to 4, the whole numbers 0 to 4 marked and each unit cut into tenths. 15/4 lies at 3.75, in the tenth from 3.7 to 3.8, between 3 and 4."
        }
      }
    ]
  },
  {
    "id": "t18-k4-p02",
    "topic": "dividing-fractions",
    "kind": "t18-k4",
    "calc": "no",
    "prompt": "Place $\\frac{11}{20}$.",
    "answer": "11/20",
    "form": "Answer as a mark on the line, or as a decimal to one place.",
    "solution": [
      "Place $\\frac{11}{20}$.",
      "The unit from 0 to 1 is cut into 20 equal parts, and the mark is the end of part 11.",
      "$\\frac{11}{20}=\\frac{11\\times 5}{20\\times 5}=\\frac{55}{100}=0.55$.",
      {
        "step": "$0.55$.",
        "figure": {
          "file": "place:check:11/20",
          "alt": "Number line from 0 to 2, the whole numbers 0 to 2 marked and each unit cut into tenths. 11/20 lies at 0.55, in the tenth from 0.5 to 0.6, between 0 and 1."
        }
      }
    ]
  },
  {
    "id": "t18-k4-p03",
    "topic": "dividing-fractions",
    "kind": "t18-k4",
    "calc": "no",
    "prompt": "Place $\\frac{13}{5}$.",
    "answer": "13/5",
    "form": "Answer as a mark on the line, or as a decimal to one place.",
    "solution": [
      "Place $\\frac{13}{5}$.",
      "$13=2\\times 5+3$, so $\\frac{13}{5}=2+\\frac{3}{5}$.",
      "The mark lies between 2 and 3, $\\frac{3}{5}$ of the way from 2 to 3.",
      "$\\frac{3}{5}=\\frac{3\\times 2}{5\\times 2}=\\frac{6}{10}=0.6$.",
      {
        "step": "$2.6$.",
        "figure": {
          "file": "place:check:13/5",
          "alt": "Number line from 0 to 3, the whole numbers 0 to 3 marked and each unit cut into tenths. 13/5 lies at 2.6, between 2 and 3."
        }
      }
    ]
  },
  {
    "id": "t18-k4-p04",
    "topic": "dividing-fractions",
    "kind": "t18-k4",
    "calc": "no",
    "prompt": "Place $\\frac{21}{25}$.",
    "answer": "21/25",
    "form": "Answer as a mark on the line, or as a decimal to one place.",
    "solution": [
      "Place $\\frac{21}{25}$.",
      "The unit from 0 to 1 is cut into 25 equal parts, and the mark is the end of part 21.",
      "$\\frac{21}{25}=\\frac{21\\times 4}{25\\times 4}=\\frac{84}{100}=0.84$.",
      {
        "step": "$0.84$.",
        "figure": {
          "file": "place:check:21/25",
          "alt": "Number line from 0 to 2, the whole numbers 0 to 2 marked and each unit cut into tenths. 21/25 lies at 0.84, in the tenth from 0.8 to 0.9, between 0 and 1."
        }
      }
    ]
  },
  {
    "id": "t18-k4-p05",
    "topic": "dividing-fractions",
    "kind": "t18-k4",
    "calc": "no",
    "prompt": "Place $\\frac{29}{8}$.",
    "answer": "29/8",
    "form": "Answer as a mark on the line, or as a decimal to one place.",
    "solution": [
      "Place $\\frac{29}{8}$.",
      "$29=3\\times 8+5$, so $\\frac{29}{8}=3+\\frac{5}{8}$.",
      "The mark lies between 3 and 4, $\\frac{5}{8}$ of the way from 3 to 4.",
      "$\\frac{5}{8}=\\frac{5\\times 125}{8\\times 125}=\\frac{625}{1\\,000}=0.625$.",
      {
        "step": "$3.625$.",
        "figure": {
          "file": "place:check:29/8",
          "alt": "Number line from 0 to 4, the whole numbers 0 to 4 marked and each unit cut into tenths. 29/8 lies at 3.625, in the tenth from 3.6 to 3.7, between 3 and 4."
        }
      }
    ]
  },
  {
    "id": "t18-k4-p06",
    "topic": "dividing-fractions",
    "kind": "t18-k4",
    "calc": "no",
    "prompt": "Place $\\frac{1}{20}$.",
    "answer": "1/20",
    "form": "Answer as a mark on the line, or as a decimal to one place.",
    "solution": [
      "Place $\\frac{1}{20}$.",
      "The unit from 0 to 1 is cut into 20 equal parts, and the mark is the end of part 1.",
      "$\\frac{1}{20}=\\frac{1\\times 5}{20\\times 5}=\\frac{5}{100}=0.05$.",
      {
        "step": "$0.05$.",
        "figure": {
          "file": "place:check:1/20",
          "alt": "Number line from 0 to 2, the whole numbers 0 to 2 marked and each unit cut into tenths. 1/20 lies at 0.05, in the tenth from 0 to 0.1, between 0 and 1."
        }
      }
    ]
  },
  {
    "id": "t18-k4-p07",
    "topic": "dividing-fractions",
    "kind": "t18-k4",
    "calc": "no",
    "prompt": "Place $\\frac{43}{20}$.",
    "answer": "43/20",
    "form": "Answer as a mark on the line, or as a decimal to one place.",
    "solution": [
      "Place $\\frac{43}{20}$.",
      "$43=2\\times 20+3$, so $\\frac{43}{20}=2+\\frac{3}{20}$.",
      "The mark lies between 2 and 3, $\\frac{3}{20}$ of the way from 2 to 3.",
      "$\\frac{3}{20}=\\frac{3\\times 5}{20\\times 5}=\\frac{15}{100}=0.15$.",
      {
        "step": "$2.15$.",
        "figure": {
          "file": "place:check:43/20",
          "alt": "Number line from 0 to 3, the whole numbers 0 to 3 marked and each unit cut into tenths. 43/20 lies at 2.15, in the tenth from 2.1 to 2.2, between 2 and 3."
        }
      }
    ]
  },
  {
    "id": "t18-k4-p08",
    "topic": "dividing-fractions",
    "kind": "t18-k4",
    "calc": "no",
    "prompt": "Place $\\frac{3}{8}$.",
    "answer": "3/8",
    "form": "Answer as a mark on the line, or as a decimal to one place.",
    "solution": [
      "Place $\\frac{3}{8}$.",
      "The unit from 0 to 1 is cut into 8 equal parts, and the mark is the end of part 3.",
      "$\\frac{3}{8}=\\frac{3\\times 125}{8\\times 125}=\\frac{375}{1\\,000}=0.375$.",
      {
        "step": "$0.375$.",
        "figure": {
          "file": "place:check:3/8",
          "alt": "Number line from 0 to 2, the whole numbers 0 to 2 marked and each unit cut into tenths. 3/8 lies at 0.375, in the tenth from 0.3 to 0.4, between 0 and 1."
        }
      }
    ]
  },
  {
    "id": "t18-k4-p09",
    "topic": "dividing-fractions",
    "kind": "t18-k4",
    "calc": "no",
    "prompt": "Place $\\frac{37}{10}$.",
    "answer": "37/10",
    "form": "Answer as a mark on the line, or as a decimal to one place.",
    "solution": [
      "Place $\\frac{37}{10}$.",
      "$37=3\\times 10+7$, so $\\frac{37}{10}=3+\\frac{7}{10}$.",
      "The mark lies between 3 and 4, $\\frac{7}{10}$ of the way from 3 to 4.",
      "$\\frac{7}{10}=0.7$.",
      {
        "step": "$3.7$.",
        "figure": {
          "file": "place:check:37/10",
          "alt": "Number line from 0 to 4, the whole numbers 0 to 4 marked and each unit cut into tenths. 37/10 lies at 3.7, between 3 and 4."
        }
      }
    ]
  },
  {
    "id": "t18-k4-p10",
    "topic": "dividing-fractions",
    "kind": "t18-k4",
    "calc": "no",
    "prompt": "Place $\\frac{5}{8}$.",
    "answer": "5/8",
    "form": "Answer as a mark on the line, or as a decimal to one place.",
    "solution": [
      "Place $\\frac{5}{8}$.",
      "The unit from 0 to 1 is cut into 8 equal parts, and the mark is the end of part 5.",
      "$\\frac{5}{8}=\\frac{5\\times 125}{8\\times 125}=\\frac{625}{1\\,000}=0.625$.",
      {
        "step": "$0.625$.",
        "figure": {
          "file": "place:check:5/8",
          "alt": "Number line from 0 to 2, the whole numbers 0 to 2 marked and each unit cut into tenths. 5/8 lies at 0.625, in the tenth from 0.6 to 0.7, between 0 and 1."
        }
      }
    ]
  },
  {
    "id": "t18-k4-p11",
    "topic": "dividing-fractions",
    "kind": "t18-k4",
    "calc": "no",
    "prompt": "Place $\\frac{17}{4}$.",
    "answer": "17/4",
    "form": "Answer as a mark on the line, or as a decimal to one place.",
    "solution": [
      "Place $\\frac{17}{4}$.",
      "$17=4\\times 4+1$, so $\\frac{17}{4}=4+\\frac{1}{4}$.",
      "The mark lies between 4 and 5, $\\frac{1}{4}$ of the way from 4 to 5.",
      "$\\frac{1}{4}=\\frac{1\\times 25}{4\\times 25}=\\frac{25}{100}=0.25$.",
      {
        "step": "$4.25$.",
        "figure": {
          "file": "place:check:17/4",
          "alt": "Number line from 0 to 5, the whole numbers 0 to 5 marked and each unit cut into tenths. 17/4 lies at 4.25, in the tenth from 4.2 to 4.3, between 4 and 5."
        }
      }
    ]
  },
  {
    "id": "t18-k4-p12",
    "topic": "dividing-fractions",
    "kind": "t18-k4",
    "calc": "no",
    "prompt": "Place $\\frac{1}{4}$.",
    "answer": "1/4",
    "form": "Answer as a mark on the line, or as a decimal to one place.",
    "solution": [
      "Place $\\frac{1}{4}$.",
      "The unit from 0 to 1 is cut into 4 equal parts, and the mark is the end of part 1.",
      "$\\frac{1}{4}=\\frac{1\\times 25}{4\\times 25}=\\frac{25}{100}=0.25$.",
      {
        "step": "$0.25$.",
        "figure": {
          "file": "place:check:1/4",
          "alt": "Number line from 0 to 2, the whole numbers 0 to 2 marked and each unit cut into tenths. 1/4 lies at 0.25, in the tenth from 0.2 to 0.3, between 0 and 1."
        }
      }
    ]
  }
]
