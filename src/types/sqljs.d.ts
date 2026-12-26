declare module 'sql.js/dist/sql-wasm-browser.js' {
  interface SqlJsDatabase {
    exec(sql: string): { columns: string[]; values: unknown[][] }[];
    close(): void;
  }
  interface SqlJsStatic {
    Database: new (data?: Uint8Array) => SqlJsDatabase;
  }
  const initSqlJs: (config?: { locateFile?: (file: string) => string }) => Promise<SqlJsStatic>;
  export default initSqlJs;
}
