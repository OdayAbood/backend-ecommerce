import { Test, TestingModule } from '@nestjs/testing';
import { getModelToken } from '@nestjs/mongoose';
import { Types } from 'mongoose';
import { FundService } from './fund.service';
import { Fund } from 'src/schemas/fund.schema';
import { Card } from 'src/schemas/card.schema';

describe('FundService - ownership and top ups', () => {
  let service: FundService;

  const fundModel = {
    create: jest.fn(),
    find: jest.fn(),
    findOneAndUpdate: jest.fn(),
    findByIdAndUpdate: jest.fn(),
  };
  const cardModel = {
    findOne: jest.fn(),
    findOneAndUpdate: jest.fn(),
    findByIdAndUpdate: jest.fn(),
  };

  const myCardId = new Types.ObjectId();
  const fundId = new Types.ObjectId().toString();
  const user = { _id: new Types.ObjectId(), haveCard: true };

  const writes = () =>
    fundModel.findOneAndUpdate.mock.calls.length +
    fundModel.findByIdAndUpdate.mock.calls.length +
    cardModel.findOneAndUpdate.mock.calls.length +
    cardModel.findByIdAndUpdate.mock.calls.length;

  beforeEach(async () => {
    jest.resetAllMocks();

    cardModel.findOne.mockResolvedValue({ _id: myCardId, availableBalance: 50 });

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        FundService,
        { provide: getModelToken(Fund.name), useValue: fundModel },
        { provide: getModelToken(Card.name), useValue: cardModel },
      ],
    }).compile();

    service = module.get<FundService>(FundService);
  });

  describe('remove', () => {
    // The cast lets this test compile before the fix adds the "user" parameter.
    const remove = (id: string, who: unknown) => (service as any).remove(id, who);

    it('only deletes a fund that belongs to the card of the logged in user', async () => {
      fundModel.findOneAndUpdate.mockResolvedValue({ _id: fundId, deleted: true });

      const result = await remove(fundId, user);

      expect(result.success).toBe(true);
      expect(fundModel.findOneAndUpdate).toHaveBeenCalledWith(
        { _id: fundId, cardid: myCardId },
        { deleted: true },
        { new: true },
      );
    });

    it('refuses to delete a fund of another user (no match for this card)', async () => {
      fundModel.findOneAndUpdate.mockResolvedValue(null);

      const result = await remove(fundId, user);

      expect(result.success).toBe(false);
    });

    it('refuses a user without a card and changes nothing', async () => {
      cardModel.findOne.mockResolvedValue(null);

      const result = await remove(fundId, user);

      expect(result.success).toBe(false);
      expect(writes()).toBe(0);
    });

    it('refuses an id that is not a valid ObjectId and changes nothing', async () => {
      const result = await remove('not-an-object-id', user);

      expect(result.success).toBe(false);
      expect(writes()).toBe(0);
    });
  });

  describe('create (top up)', () => {
    it.each([[-5], [0], [NaN], [Infinity], ['10'], [undefined]])(
      'rejects the invalid amount %p and changes nothing',
      async (amount) => {
        const result = await service.create({ fund: amount as any }, user);

        expect(result?.success).toBe(false);
        expect(writes()).toBe(0);
      },
    );

    it('adds the money with one atomic $inc and returns only the new balance', async () => {
      cardModel.findOneAndUpdate.mockResolvedValue({
        _id: myCardId,
        availableBalance: 150,
        pinCard: 'secret-hash',
      });
      fundModel.create.mockResolvedValue({ _id: 'f1', fund: 100 });

      const result: any = await service.create({ fund: 100 }, user);

      expect(result.success).toBe(true);
      expect(cardModel.findOneAndUpdate).toHaveBeenCalledWith(
        { userid: user._id },
        { $inc: { availableBalance: 100 } },
        { new: true },
      );
      expect(result.balance).toBe(150);
      expect(JSON.stringify(result)).not.toContain('secret-hash');
    });
  });
});
