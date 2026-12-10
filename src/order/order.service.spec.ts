import { Test, TestingModule } from '@nestjs/testing';
import { getModelToken } from '@nestjs/mongoose';
import { Types } from 'mongoose';
import { OrderService } from './order.service';
import { Order } from 'src/schemas/orderSchema';
import { Card } from 'src/schemas/card.schema';
import { Product } from 'src/schemas/productSchema';

describe('OrderService - order integrity', () => {
  let service: OrderService;

  const orderModel = { create: jest.fn(), find: jest.fn() };
  const cardModel = {
    findOne: jest.fn(),
    findByIdAndUpdate: jest.fn(),
    findOneAndUpdate: jest.fn(),
  };
  const productModel = { find: jest.fn(), findOneAndUpdate: jest.fn() };

  const productId = new Types.ObjectId().toString();
  const user = { _id: new Types.ObjectId(), name: 'Test User', haveCard: true };

  // Prices come from the database (20 per keyboard), never from the client.
  const keyboard = { _id: productId, name: 'Keyboard', price: 20, amount: 5 };

  const orderOf = (quantity: unknown, extra: object = {}) =>
    ({ products: [{ productId, quantity, ...extra }] }) as any;

  beforeEach(async () => {
    jest.resetAllMocks();

    productModel.find.mockResolvedValue([keyboard]);
    productModel.findOneAndUpdate.mockResolvedValue({ amount: 3 });
    cardModel.findOneAndUpdate.mockResolvedValue({ availableBalance: 60 });
    orderModel.create.mockResolvedValue({ _id: 'o1' });
    // Used only by the old implementation, so the tests fail by assertion and not by a crash.
    cardModel.findOne.mockResolvedValue({ _id: 'c1', availableBalance: 100 });
    cardModel.findByIdAndUpdate.mockResolvedValue({});

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        OrderService,
        { provide: getModelToken(Order.name), useValue: orderModel },
        { provide: getModelToken(Card.name), useValue: cardModel },
        { provide: getModelToken(Product.name), useValue: productModel },
      ],
    }).compile();

    service = module.get<OrderService>(OrderService);
  });

  it('computes the total from the database prices and ignores a price sent by the client', async () => {
    const result = await service.create(orderOf(2, { price: 0.01 }), user);

    expect(result.success).toBe(true);
    expect(orderModel.create).toHaveBeenCalledWith(
      expect.objectContaining({ totalPrice: 40 }),
    );
  });

  it.each([[0], [-1], [1.5], ['2'], [undefined]])(
    'rejects the invalid quantity %p',
    async (quantity) => {
      const result = await service.create(orderOf(quantity), user);

      expect(result.success).toBe(false);
      expect(orderModel.create).not.toHaveBeenCalled();
      expect(cardModel.findOneAndUpdate).not.toHaveBeenCalled();
    },
  );

  it('rejects an order for a product that does not exist', async () => {
    productModel.find.mockResolvedValue([]);

    const result = await service.create(orderOf(1), user);

    expect(result.success).toBe(false);
    expect(orderModel.create).not.toHaveBeenCalled();
  });

  it('does not create the order or charge the card when the stock is not enough', async () => {
    productModel.findOneAndUpdate.mockResolvedValueOnce(null); // conditional stock update did not match

    const result = await service.create(orderOf(10), user);

    expect(result.success).toBe(false);
    expect(cardModel.findOneAndUpdate).not.toHaveBeenCalled();
    expect(orderModel.create).not.toHaveBeenCalled();
  });

  it('does not save the order and gives the stock back when the balance is not enough', async () => {
    cardModel.findOneAndUpdate.mockResolvedValueOnce(null); // conditional debit did not match

    const result = await service.create(orderOf(2), user);

    expect(result.success).toBe(false);
    expect(orderModel.create).not.toHaveBeenCalled();
    expect(productModel.findOneAndUpdate).toHaveBeenLastCalledWith(
      { _id: productId },
      { $inc: { amount: 2 } },
    );
  });

  it('takes the stock and the money with atomic conditional updates, then saves the order', async () => {
    const result = await service.create(orderOf(2), user);

    expect(result.success).toBe(true);
    expect(productModel.findOneAndUpdate).toHaveBeenCalledWith(
      { _id: productId, amount: { $gte: 2 } },
      { $inc: { amount: -2 } },
      { new: true },
    );
    expect(cardModel.findOneAndUpdate).toHaveBeenCalledWith(
      { userid: user._id, availableBalance: { $gte: 40 } },
      { $inc: { availableBalance: -40 } },
      { new: true },
    );
    expect(orderModel.create).toHaveBeenCalledTimes(1);
    expect(orderModel.create).toHaveBeenCalledWith(
      expect.objectContaining({
        userid: user._id,
        totalPrice: 40,
        products: [{ productId, name: 'Keyboard', price: 20, quantity: 2 }],
      }),
    );
  });

  it('merges the same product sent twice into one line', async () => {
    const result = await service.create(
      { products: [{ productId, quantity: 1 }, { productId, quantity: 1 }] } as any,
      user,
    );

    expect(result.success).toBe(true);
    expect(orderModel.create).toHaveBeenCalledWith(
      expect.objectContaining({
        totalPrice: 40,
        products: [{ productId, name: 'Keyboard', price: 20, quantity: 2 }],
      }),
    );
  });
});
