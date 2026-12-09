import { Test, TestingModule } from '@nestjs/testing';
import { getModelToken } from '@nestjs/mongoose';
import { CardService } from './card.service';
import { Card } from 'src/schemas/card.schema';
import { User } from 'src/schemas/userSchema';
import { Fund } from 'src/schemas/fund.schema';

describe('CardService - secrets', () => {
  let service: CardService;

  const cardModel = {
    create: jest.fn(),
    findOne: jest.fn(),
  };
  const userModel = { findByIdAndUpdate: jest.fn() };
  const fundModel = { create: jest.fn() };

  const dto = { password: 'card-password', secretKey: 'card-secret', pinCard: '1234' };
  const user = { _id: 'u1', haveCard: false };

  // What the database would hand back (already hashed values).
  const storedCard = {
    _id: 'c1',
    userid: 'u1',
    password: 'stored-hash-1',
    secretKey: 'stored-hash-2',
    pinCard: 'stored-hash-3',
    availableBalance: 50,
  };

  const expectNoSecrets = (value: unknown) => {
    const text = JSON.stringify(value);
    for (const secret of ['stored-hash-1', 'stored-hash-2', 'stored-hash-3', 'user-hash']) {
      expect(text).not.toContain(secret);
    }
  };

  beforeEach(async () => {
    jest.resetAllMocks();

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

  it('does not store the card password, secretKey and pinCard as plain text', async () => {
    cardModel.create.mockResolvedValue(storedCard);
    userModel.findByIdAndUpdate.mockResolvedValue({ _id: 'u1', password: 'user-hash' });

    await service.create(dto, user);

    expect(cardModel.create).toHaveBeenCalledTimes(1);
    const saved = cardModel.create.mock.calls[0][0];
    expect(saved.password).not.toBe(dto.password);
    expect(saved.secretKey).not.toBe(dto.secretKey);
    expect(saved.pinCard).not.toBe(dto.pinCard);
  });

  it('does not return card secrets or the user document when a card is created', async () => {
    cardModel.create.mockResolvedValue(storedCard);
    userModel.findByIdAndUpdate.mockResolvedValue({ _id: 'u1', password: 'user-hash' });

    const result = await service.create(dto, user);

    expect(result?.success).toBe(true);
    expectNoSecrets(result);
  });

  it('does not return card secrets when the user reads the card', async () => {
    cardModel.findOne.mockResolvedValue(storedCard);

    const result: any = await service.getCard(user);

    expect(result.success).toBe(true);
    expect(result.card.availableBalance).toBe(50);
    expectNoSecrets(result);
  });
});
