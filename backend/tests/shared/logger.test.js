/* eslint-env jest */
const {
  Logger, WinstonLogger, NullLogger, NotImplementedError
} = require('../../src/shared/logger');

describe('Logger', () => {
  test('base Logger throws NotImplementedError on all methods', () => {
    const base = new Logger();
    expect(() => base.info('hi')).toThrow(NotImplementedError);
    expect(() => base.warn('hi')).toThrow(NotImplementedError);
    expect(() => base.error('hi')).toThrow(NotImplementedError);
    expect(() => base.debug('hi')).toThrow(NotImplementedError);
  });

  test('NullLogger records log entries in memory', () => {
    const logger = new NullLogger();
    logger.info('started', { port: 5000 });
    logger.error('failed', { code: 500 });

    expect(logger.entries).toEqual([
      { level: 'info', message: 'started', meta: { port: 5000 } },
      { level: 'error', message: 'failed', meta: { code: 500 } }
    ]);
  });

  test('WinstonLogger delegates to injected winston-like instance', () => {
    const mockWinston = {
      info: jest.fn(),
      warn: jest.fn(),
      error: jest.fn(),
      debug: jest.fn()
    };
    const logger = new WinstonLogger(mockWinston);

    logger.info('msg', { a: 1 });
    logger.warn('warn');
    logger.error('err');
    logger.debug('dbg');

    expect(mockWinston.info).toHaveBeenCalledWith('msg', { a: 1 });
    expect(mockWinston.warn).toHaveBeenCalledWith('warn', {});
    expect(mockWinston.error).toHaveBeenCalledWith('err', {});
    expect(mockWinston.debug).toHaveBeenCalledWith('dbg', {});
  });
});
