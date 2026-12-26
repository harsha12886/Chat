import type { Request, Response, NextFunction } from 'express';
import { type ZodTypeAny, ZodError } from 'zod';
import { Errors } from '../utils/errors.js';

type ValidationTarget = 'body' | 'query' | 'params';

export function validate(schema: ZodTypeAny, target: ValidationTarget = 'body') {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const input = target === 'body' ? (req.body ?? {}) : req[target];
    const result = schema.safeParse(input);
    if (!result.success) {
      next(
        Errors.badRequest('Validation failed', formatZodError(result.error))
      );
      return;
    }
    if (target === 'body') {
      req.body = result.data;
    } else if (target === 'query') {
      Object.assign(req.query, result.data);
    } else {
      Object.assign(req.params, result.data);
    }
    next();
  };
}

function formatZodError(err: ZodError): Record<string, string[]> {
  return err.flatten().fieldErrors as Record<string, string[]>;
}
