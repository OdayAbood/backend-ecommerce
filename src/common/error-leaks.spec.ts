import { Logger } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { getModelToken } from '@nestjs/mongoose';
import { UserService } from 'src/user/user.service';
import { CardService } from 'src/card/card.service';
import { FundService } from 'src/fund/fund.service';
import { OrderService } from 'src/order/order.service';
import { ProductService } from 'src/product/product.service';
import { JwtFunction } from 'src/JWT/jwt.function';
import { User } from 'src/schemas/userSchema';
import { Card } from 'src/schemas/card.schema';
import { Fund } from 'src/schemas/fund.schema';
import { Order } from 'src/schemas/orderSchema';
import { Product } from 'src/schemas/productSchema';

// A database error that carries internal details (like real Mongoose errors do).
const dbError = Object.assign(new Error('db exploded'), {
  connectionString: 'mongodb://user:pass@internal-host:27017/shop',
});

// Fake model where every query fails.
const failingModel = () => ({
  find: jest.fn().mockRejectedValue(dbError),
  findOne: jest.fn().mockRejectedValue(dbError),
  findById: jest.fn().mockRejectedValue(dbError),
  create: jest.fn().mockRejectedValue(dbError),
  findByIdAndUpdate: jest.fn().mockRejectedValue(dbError),
  findOneAndUpdate: jest.fn().mockRejectedValue(dbError),
  findByIdAndDelete: jest.fn().mockRejectedValue(dbError),
});

describe('Services must not leak raw database errors to the client', () => {
  let users: UserService;
  let cards: CardService;
  let funds: FundService;
  let orders: OrderService;
  let products: ProductService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UserService,
        CardService,
        FundService,
        OrderService,
        ProductService,
        { provide: JwtFunction, useValue: { createToken: jest.fn() } },
        { provide: getModelToken(User.name), useValue: failingModel() },
        { provide: getModelToken(Card.name), useValue: failingModel() },
        { provide: getModelToken(Fund.name), useValue: failingModel() },
        { provide: getModelToken(Order.name), useValue: failingModel() },
        { provide: getModelToken(Product.name), useValue: failingModel() },
      ],
    }).compile();

    users = module.get(UserService);
    cards = module.get(CardService);
    funds = module.get(FundService);
    orders = module.get(OrderService);
    products = module.get(ProductService);

    jest.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  const user = { _id: 'u1', name: 'Test User', haveCard: true };

  const calls: Record<string, () => Promise<unknown>> = {
    'UserService.signUpUser': () =>
      users.signUpUser({ name: 'Test User', email: 'a@b.co', password: 'Password123!' }),
    'UserService.signInUser': () =>
      users.signInUser({ email: 'a@b.co', password: 'Password123!' }),
    'CardService.getCard': () => cards.getCard(user),
    'FundService.findAll': () => funds.findAll(user),
    'OrderService.findAll': () => orders.findAll(user),
    'ProductService.getAllProduct': () => products.getAllProduct(),
  };

  it.each(Object.keys(calls))('%s returns a generic error and logs the details on the server', async (name) => {
    const result = await calls[name]();

    expect(result).not.toHaveProperty('err');
    expect(JSON.stringify(result)).not.toContain('mongodb://');
    expect(result).toMatchObject({ success: false, error: true });
    expect(Logger.prototype.error).toHaveBeenCalled();
  });
});
