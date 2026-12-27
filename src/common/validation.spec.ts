import { BadRequestException } from '@nestjs/common';
import { buildValidationPipe } from 'src/common/validation';
import { CreateUserDto, SignUserDto } from 'src/user/UserDto/UserDto';
import { CreateCardDto } from 'src/card/dto/create-card.dto';
import { TransferDto } from 'src/card/dto/transfer.dto';
import { CreateFundDto } from 'src/fund/dto/create-fund.dto';
import { CreateOrderDto } from 'src/order/dto/create-order.dto';
import { CreateProduct } from 'src/product/ProductDto/CreateProduct.Dto';
import { UpdateProduct } from 'src/product/ProductDto/Update.Product.Dto';

const pipe = buildValidationPipe();
const run = (metatype: new () => object, body: unknown) =>
  pipe.transform(body, { type: 'body', metatype });

const validProductId = '64b7f0f0f0f0f0f0f0f0f0f1';

// [name, DTO class, request body]
type Case = [string, new () => object, unknown];

describe('Input validation (DTO rules + ValidationPipe)', () => {
  describe('accepts valid input', () => {
    const accepted: Case[] = [
      ['sign up', CreateUserDto, { name: 'Test User', email: 'a@b.co', password: 'Password123!' }],
      ['sign in', SignUserDto, { email: 'a@b.co', password: 'Password123!' }],
      ['card', CreateCardDto, { password: 'card-pass', secretKey: 'card-secret', pinCard: '1234' }],
      ['transfer', TransferDto, { balance: 25.5 }],
      ['fund', CreateFundDto, { fund: 100 }],
      ['order', CreateOrderDto, { products: [{ productId: validProductId, quantity: 2 }] }],
      ['new product', CreateProduct, { name: 'Keyboard', price: 19.99, amount: 5 }],
      ['product update', UpdateProduct, { price: 25 }],
    ];

    it.each(accepted)('%s', async (_name, Dto, body) => {
      await expect(run(Dto, body)).resolves.toMatchObject(body as object);
    });
  });

  describe('rejects invalid input with 400', () => {
    const rejected: Case[] = [
      ['sign up with a short password', CreateUserDto, { name: 'T', email: 'a@b.co', password: '123' }],
      ['sign up with an invalid email', CreateUserDto, { name: 'T', email: 'nope', password: 'Password123!' }],
      ['sign up with an extra property (role)', CreateUserDto, { name: 'T', email: 'a@b.co', password: 'Password123!', role: 'admin' }],
      ['sign in with a NoSQL operator as email', SignUserDto, { email: { $ne: null }, password: 'x' }],
      ['sign in with a huge password (hashing DoS)', SignUserDto, { email: 'a@b.co', password: 'x'.repeat(129) }],
      ['card with letters in the pin', CreateCardDto, { password: 'card-pass', secretKey: 'card-secret', pinCard: 'abcd' }],
      ['transfer of a negative amount', TransferDto, { balance: -5 }],
      ['transfer of zero', TransferDto, { balance: 0 }],
      ['transfer of an amount sent as text', TransferDto, { balance: '100' }],
      ['transfer with more than 2 decimals', TransferDto, { balance: 1.234 }],
      ['fund of a negative amount', CreateFundDto, { fund: -1 }],
      ['fund with a client chosen status', CreateFundDto, { fund: 10, status: 'Completed' }],
      ['order with an empty product list', CreateOrderDto, { products: [] }],
      ['order with quantity 0', CreateOrderDto, { products: [{ productId: validProductId, quantity: 0 }] }],
      ['order with an invalid product id', CreateOrderDto, { products: [{ productId: 'nope', quantity: 1 }] }],
      ['order with a client price', CreateOrderDto, { products: [{ productId: validProductId, quantity: 1, price: 0.01 }] }],
      ['product with a negative price', CreateProduct, { name: 'A', price: -1, amount: 1 }],
      ['product with an extra property', CreateProduct, { name: 'A', price: 1, amount: 1, isAdmin: true }],
      ['product update with an extra property', UpdateProduct, { price: 5, role: 'admin' }],
    ];

    it.each(rejected)('%s', async (_name, Dto, body) => {
      await expect(run(Dto, body)).rejects.toBeInstanceOf(BadRequestException);
    });
  });
});
