import { Logger } from '@nestjs/common';
import { EventEmitter } from 'node:events';
import type { Request, Response } from 'express';
import { RequestLoggerMiddleware } from './request-logger.middleware';

it('logs request timing without query parameters or credentials', () => {
  const log = jest.spyOn(Logger.prototype, 'log').mockImplementation(() => {});
  try {
    const req = {
      method: 'GET',
      originalUrl: '/dishes?secret=test',
      path: '/dishes',
    } as Request;
    const res = Object.assign(new EventEmitter(), { statusCode: 200 });
    new RequestLoggerMiddleware().use(req, res as Response, jest.fn());
    res.emit('finish');
    expect(log).toHaveBeenCalledWith(
      expect.stringMatching(/^GET \/dishes 200 - \d+ms$/),
    );
  } finally {
    log.mockRestore();
  }
});
