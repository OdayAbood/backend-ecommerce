import { Test, TestingModule } from '@nestjs/testing';
import { getModelToken } from '@nestjs/mongoose';
import { Types } from 'mongoose';
import { CardService } from './card.service';
import { Card } from 'src/schemas/card.schema';
import { User } from 'src/schemas/userSchema';
import { Fund } from 'src/schemas/fund.schema';

describe('CardService - transfers', () => {
  let service: CardService;

  const cardModel = {
    findOne: jest.fn(),
    findById: jest.fn(),
    findOneAndUpdate: jest.fn(),
    findByIdAndUpdate: jest.fn(),
  };
  const userModel = {};
  const fundModel = { create: jest.fn() };

  const senderCardId = new Types.ObjectId();
  const receiverCardId = new Types.ObjectId();
  const user = { _id: new Types.ObjectId() };

  // Total number of write operations done on cards, whatever method was used.
  const cardWrites = () =>
    cardModel.findOneAndUpdate.mock.calls.length +
    cardModel.findByIdAndUpdate.mock.calls.length;

  beforeEach(async () => {
    jest.resetAllMocks();

    cardModel.findOne.mockResolvedValue({ _id: senderCardId, availableBalance: 500 });
    cardModel.findById.mockResolvedValue({ _id: receiverCardId, availableBalance: 10 });
    fundModel.create.mockResolvedValue({});

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CardService,
        { provide: getModelToken(Card.name), useValue: cardModel },
        { provide: getModelToken(User.name), useValue: userModel },
        { provide: getModelToken(Fund.name), useValue: fundModel },
      ],
    }).compile();

    service = module.get<CardService>(CardService);
  });

  it.each([[-100], [0], [NaN], [Infinity], ['100'], [undefined]])(
    'rejects the invalid amount %p without touching any balance',
    async (amount) => {
      const result = await service.transacte(receiverCardId.toString(), user, {
        balance: amount as any,
      });

      expect(result.success).toBe(false);
      expect(cardWrites()).toBe(0);
    },
  );

  it('rejects a transfer to the sender own card', async () => {
    cardModel.findById.mockResolvedValue({ _id: senderCardId, availableBalance: 500 });

    const result = await service.transacte(senderCardId.toString(), user, { balance: 100 });

    expect(result.success).toBe(false);
    expect(cardWrites()).toBe(0);
  });

  it('rejects an id that is not a valid ObjectId', async () => {
    const result = await service.transacte('not-an-object-id', user, { balance: 100 });

    expect(result.success).toBe(false);
    expect(cardWrites()).toBe(0);
  });

  it('debits the sender with one atomic conditional update and credits the receiver', async () => {
    cardModel.findOneAndUpdate
      .mockResolvedValueOnce({ _id: senderCardId, availableBalance: 400 })
      .mockResolvedValueOnce({ _id: receiverCardId, availableBalance: 110 });

    const result = await service.transacte(receiverCardId.toString(), user, { balance: 100 });

    expect(result.success).toBe(true);
    expect(cardModel.findOneAndUpdate).toHaveBeenNthCalledWith(
      1,
      { _id: senderCardId, availableBalance: { $gte: 100 } },
      { $inc: { availableBalance: -100 } },
      { new: true },
    );
    expect(cardModel.findOneAndUpdate).toHaveBeenNthCalledWith(
      2,
      { _id: receiverCardId },
      { $inc: { availableBalance: 100 } },
      { new: true },
    );
  });

  it('does not credit the receiver when the sender balance is not enough', async () => {
    cardModel.findOneAndUpdate.mockResolvedValueOnce(null); // the conditional debit did not match

    const result = await service.transacte(receiverCardId.toString(), user, { balance: 1000 });

    expect(result.success).toBe(false);
    expect(cardModel.findOneAndUpdate).toHaveBeenCalledTimes(1);
  });

  it('gives the money back to the sender if crediting the receiver fails', async () => {
    cardModel.findOneAndUpdate
      .mockResolvedValueOnce({ _id: senderCardId, availableBalance: 400 }) // debit ok
      .mockResolvedValueOnce(null) // credit failed
      .mockResolvedValueOnce({}); // refund

    const result = await service.transacte(receiverCardId.toString(), user, { balance: 100 });

    expect(result.success).toBe(false);
    expect(cardModel.findOneAndUpdate).toHaveBeenNthCalledWith(
      3,
      { _id: senderCardId },
      { $inc: { availableBalance: 100 } },
    );
  });

  it('does not return the other card document (it holds secrets)', async () => {
    cardModel.findById.mockResolvedValue({
      _id: receiverCardId,
      availableBalance: 10,
      pinCard: 'receiver-secret-hash',
    });
    cardModel.findOneAndUpdate
      .mockResolvedValueOnce({ _id: senderCardId, availableBalance: 400, pinCard: 'sender-secret-hash' })
      .mockResolvedValueOnce({ _id: receiverCardId, availableBalance: 110, pinCard: 'receiver-secret-hash' });

    const result = await service.transacte(receiverCardId.toString(), user, { balance: 100 });

    const text = JSON.stringify(result);
    expect(text).not.toContain('receiver-secret-hash');
    expect(text).not.toContain('sender-secret-hash');
  });
});
