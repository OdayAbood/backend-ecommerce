import { Test, TestingModule } from '@nestjs/testing';
import { getModelToken } from '@nestjs/mongoose';
import { Types } from 'mongoose';
import { ProductService } from './product.service';
import { Product } from 'src/schemas/productSchema';

describe('ProductService - only known fields reach the database', () => {
  let service: ProductService;

  const productModel = {
    create: jest.fn(),
    find: jest.fn(),
    findByIdAndUpdate: jest.fn(),
    findByIdAndDelete: jest.fn(),
  };
  const id = new Types.ObjectId().toString();

  const writes = () =>
    productModel.create.mock.calls.length +
    productModel.findByIdAndUpdate.mock.calls.length +
    productModel.findByIdAndDelete.mock.calls.length;

  beforeEach(async () => {
    jest.resetAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      providers: [ProductService, { provide: getModelToken(Product.name), useValue: productModel }],
    }).compile();

    service = module.get<ProductService>(ProductService);
  });

  it('creates a product from name, price and amount only', async () => {
    productModel.create.mockResolvedValue({ _id: id });

    const result = await service.addNewProduct({
      name: 'Keyboard',
      price: 20,
      amount: 5,
      isAdmin: true,
    } as any);

    expect(result.success).toBe(true);
    expect(productModel.create).toHaveBeenCalledWith({ name: 'Keyboard', price: 20, amount: 5 });
  });

  it('updates only name, price and amount (no mass assignment)', async () => {
    productModel.findByIdAndUpdate.mockResolvedValue({ name: 'New name' });

    const result = await service.updateProduct(id, {
      name: 'New name',
      _id: 'another-id',
      role: 'admin',
    } as any);

    expect(result.success).toBe(true);
    expect(productModel.findByIdAndUpdate).toHaveBeenCalledWith(
      id,
      { name: 'New name' },
      { new: true },
    );
  });

  it('can set the stock to 0', async () => {
    productModel.findByIdAndUpdate.mockResolvedValue({ name: 'Keyboard' });

    const result = await service.updateProduct(id, { amount: 0 });

    expect(result.success).toBe(true);
    expect(productModel.findByIdAndUpdate).toHaveBeenCalledWith(id, { amount: 0 }, { new: true });
  });

  it('refuses an update with nothing to change', async () => {
    const result = await service.updateProduct(id, {});

    expect(result.success).toBe(false);
    expect(writes()).toBe(0);
  });

  it('refuses an id that is not a valid ObjectId (update and delete)', async () => {
    const updated = await service.updateProduct('not-an-id', { name: 'x' });
    const deleted = await service.deleteProduct('not-an-id');

    expect(updated.success).toBe(false);
    expect(deleted.success).toBe(false);
    expect(writes()).toBe(0);
  });
});
