import '../support/commands';

/**
 * Seed de datos de ejemplo vía API, logueado como el usuario de Cypress.
 * Idempotente: los snippets que ya existen (por nombre) se saltean.
 *
 *   npx cypress run --config specPattern=cypress/seed/seed.cy.ts \
 *     --env API=https://snippetdev.duckdns.org   (con CYPRESS_SHARE_WITH='auth0|...':
 *     --env convierte '|' en ',')
 */

type Test = { name: string; inputs?: string[]; expectedOutputs: string[]; envs?: Record<string, string> };
type Seed = { name: string; description: string; version: '1.0' | '1.1'; content: string; tests?: Test[]; share?: boolean };

const SEEDS: Seed[] = [
  {
    name: 'Hola mundo', description: 'El clásico primer programa', version: '1.0', share: true,
    content: 'let saludo: string = "Hola, mundo";\nprintln(saludo);\n',
    tests: [{ name: 'Imprime el saludo', expectedOutputs: ['Hola, mundo'] }],
  },
  {
    name: 'Calculadora', description: 'Variables numéricas y precedencia', version: '1.0', share: true,
    content: 'let a: number = 20;\nlet b: number = 5;\nlet resultado: number = a / b + 2;\nprintln("Resultado: " + resultado);\n',
    tests: [
      { name: 'Divide y suma', expectedOutputs: ['Resultado: 6'] },
      { name: 'Test inválido a propósito', expectedOutputs: ['Resultado: 7'] },
    ],
  },
  {
    name: 'Aritmética', description: 'Precedencia, decimales y concatenación', version: '1.0',
    content: 'println(2 + 3 * 4 - 6 / 2);\nprintln(10 / 4);\nprintln("Total: " + 1 + 2);\nprintln(1 + 2 + " manzanas");\n',
    tests: [{ name: 'Cuatro líneas', expectedOutputs: ['11', '2.5', 'Total: 12', '3 manzanas'] }],
  },
  {
    name: 'Código desprolijo', description: 'Para probar el formatter (US 11 y 12)', version: '1.0',
    content: 'let a:number=20;\nlet b:number=10;\nprintln(a+b);\n',
    tests: [{ name: 'Suma 30', expectedOutputs: ['30'] }],
  },
  {
    name: 'Nombres en snake_case', description: 'Viola la regla de linting de camelCase (US 14 y 15)', version: '1.0',
    content: 'let mi_variable: number = 10;\nprintln(mi_variable + 5);\n',
    tests: [{ name: 'Suma 15', expectedOutputs: ['15'] }],
  },
  {
    name: 'Condicionales', description: 'const, boolean e if/else de PrintScript 1.1', version: '1.1', share: true,
    content: 'const saludo: string = "Hola";\nconst activo: boolean = true;\nif (activo) {\n    println(saludo + ", 1.1 está activo");\n} else {\n    println("No activo");\n}\n',
    tests: [{ name: 'Rama verdadera', expectedOutputs: ['Hola, 1.1 está activo'] }],
  },
  {
    name: 'Saludo interactivo', description: 'readInput: pide datos mientras corre (US 10)', version: '1.1',
    content: 'const nombre: string = readInput("¿Cómo te llamás?");\nconst edad: number = readInput("¿Cuántos años tenés?");\nconst proximo: number = edad + 1;\nprintln("Hola " + nombre);\nprintln("El año que viene tenés " + proximo);\n',
    tests: [{
      name: 'Ana de 30', inputs: ['Ana', '30'],
      expectedOutputs: ['¿Cómo te llamás?', '¿Cuántos años tenés?', 'Hola Ana', 'El año que viene tenés 31'],
    }],
  },
  {
    name: 'Variables de entorno', description: 'readEnv con string y number', version: '1.1',
    content: 'const usuario: string = readEnv("NOMBRE");\nconst veces: number = readEnv("VECES");\nprintln("Hola " + usuario);\nprintln(veces * 2);\n',
    tests: [{ name: 'Ana por 21', envs: { NOMBRE: 'Ana', VECES: '21' }, expectedOutputs: ['Hola Ana', '42'] }],
  },
];

it('seed', () => {
  const api = `${Cypress.env('API')}/snippet-service`;
  const shareWith: string | undefined = Cypress.env('SHARE_WITH');
  const log: string[] = [];

  cy.loginToAuth0(Cypress.env('AUTH0_USERNAME'), Cypress.env('AUTH0_PASSWORD'));
  cy.visit('/');
  cy.window().then((win) => {
    const key = Object.keys(win.localStorage).find((k) => k.startsWith('@@auth0spajs@@') && !k.includes('@@user@@'))!;
    const headers = { Authorization: `Bearer ${JSON.parse(win.localStorage.getItem(key)!).body.access_token}` };
    const req = (method: string, url: string, body?: Cypress.RequestBody) =>
      cy.request({ method, url: `${api}${url}`, body, headers, failOnStatusCode: false });

    req('POST', '/rules/initialize').then((r) => log.push(`reglas por defecto: ${r.status}`));

    req('POST', '/snippet/filter?page=0&page_size=200', {}).then((r) => {
      const list = (Object.values(r.body).find(Array.isArray) ?? []) as { name: string; id: string }[];
      const existing = new Map(list.map((s) => [s.name, s.id]));
      const share = (seed: Seed, id: string) => {
        if ((seed.share || Cypress.env('SHARE_ALL')) && shareWith) {
          req('PUT', `/snippet/${id}/share`, { userId: shareWith, action: 'READ' })
            .then((sr) => log.push(`    compartido: ${sr.status}`));
        }
      };

      SEEDS.forEach((seed) => {
        if (existing.has(seed.name)) { log.push(`= ${seed.name} (ya existía)`); share(seed, existing.get(seed.name)!); return; }
        req('POST', '/snippet/create/text', {
          name: seed.name, description: seed.description, language: 'printscript', version: seed.version, content: seed.content,
        }).then((created) => {
          if (created.status >= 300) { log.push(`✗ ${seed.name}: ${created.status} ${JSON.stringify(created.body)}`); return; }
          const id = created.body.id;
          log.push(`+ ${seed.name} (${seed.version})`);
          (seed.tests ?? []).forEach((t) =>
            req('POST', '/test/create', { snippetId: id, name: t.name, inputs: t.inputs ?? [], expectedOutputs: t.expectedOutputs, envs: t.envs ?? {} })
              .then((tr) => log.push(`    test "${t.name}": ${tr.status}`)));
          share(seed, id);
        });
      });
    });
  });
  cy.then(() => cy.writeFile(Cypress.env('OUT'), log.join('\n')));
});
