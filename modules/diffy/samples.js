export const samples={
 Logs:['10:01:02 pid=315 Database connected\n10:01:03 Auth initialized\n10:01:04 Cache initialized\n10:01:05 Server started in 3200ms','11:32:01 pid=942 Database connected\n11:32:02 Auth initialized\n11:32:03 ERROR Cache connection timeout\n11:32:04 WARN Retrying connection\n11:32:05 WARN Retrying connection\n11:32:09 Server started in 8700ms'],
 JSON:['{\n  "timeout": 30,\n  "debug": false,\n  "region": "west"\n}','{\n  "region": "west",\n  "timeout": 60,\n  "debug": true,\n  "cache": "on"\n}'],
 YAML:['spec:\n  replicas: 3\n  containers:\n    - name: acme\n      memory: 512Mi\n      readinessProbe:\n        path: /health','spec:\n  replicas: 6\n  containers:\n    - name: acme\n      memory: 256Mi'],
 Markdown:['# Release notes\n\n* Retry twice\n* Cache enabled','# Release notes\n\n* Retry **five** times\n* Cache enabled\n* Audit logs'],
 HTML:['<style>button {background: coral; padding: 12px}</style>\n<h2>Acme orders</h2>\n<button>Buy</button>','<style>button {background: teal; color:white; padding: 18px; border-radius:12px}</style>\n<h2>Acme orders</h2>\n<button>Buy now</button>'],
 Text:['function retry() {\n  return 3\n}','function retry() {\n  return 5\n}'],
 Images:['','']
}
