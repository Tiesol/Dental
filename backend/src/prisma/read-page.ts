import { Prisma } from '@prisma/client';
import { Page, PageRequest, toPage } from '../common/pagination/page';
import { PrismaService } from './prisma.service';

// Cuenta y lee la página en una sola transacción REPEATABLE READ: ambas consultas ven la misma
// foto de la BD, así el total no contradice a las filas si otra petición escribe entre ambas.
export async function readPage<Row, Item>(
  prisma: PrismaService,
  queries: { count: Prisma.PrismaPromise<number>; rows: Prisma.PrismaPromise<Row[]> },
  request: PageRequest,
  toItem: (row: Row) => Item,
): Promise<Page<Item>> {
  const [total, rows] = await prisma.$transaction([queries.count, queries.rows], {
    isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead,
  });
  return toPage(rows.map(toItem), total, request);
}
