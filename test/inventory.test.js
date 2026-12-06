'use strict';

var test = require('node:test');
var assert = require('node:assert/strict');

var inventory = require('../lib/inventory');
var orders = require('../lib/orders');

test('CORRECT BEHAVIOUR: exactly sellable stock is allowed and cancellation restores it only once', function () {
  var sellableProduct = { id: 10, name: 'Rice', stock: 4, reserved: 3 };
  assert.deepEqual(inventory.check([sellableProduct], [{ id: 10, qty: 1 }]), { ok: true });
  assert.deepEqual(inventory.check([sellableProduct], [{ id: 10, qty: 2 }]), {
    ok: false,
    msg: 'Rice is out of stock (1 sellable available)'
  });
  assert.deepEqual(inventory.check([sellableProduct], [
    { id: 10, qty: 1 }, { id: 10, qty: 1 }
  ]), {
    ok: false,
    msg: 'Rice is out of stock (1 sellable available)'
  });

  var product = {
    id: 1,
    sku: 'SKU-1',
    name: 'Rice',
    hsn: '1006',
    price: 50,
    stock: 4,
    reserved: 3
  };
  var item = {
    id: product.id,
    sku: product.sku,
    name: product.name,
    hsn: product.hsn,
    price: product.price,
    qty: 1
  };
  var db = {
    products: [product],
    orders: [{
      id: 1001,
      paymentMode: 'cash',
      status: 'pending',
      items: [item],
      total: 50
    }]
  };

  inventory.reserve(db.products, [item]);
  assert.equal(product.stock, 3);
  var firstCancel = orders.cancel(db, 1001, 'Characterization test');
  assert.equal(firstCancel.ok, true);
  assert.equal(product.stock, 4);
  assert.equal(product.reserved, 3);

  var secondCancel = orders.cancel(db, 1001, 'Characterization test');
  assert.equal(secondCancel.ok, false);
  assert.equal(product.stock, 4);
  assert.equal(product.reserved, 3);
});

test('CORRECT BEHAVIOUR: inventory.check allows exact sellable quantity and rejects greater quantities', function () {
  var products = [{ id: 1, name: 'Rice', stock: 1, reserved: 0 }];

  assert.deepEqual(inventory.check(products, [{ id: 1, qty: 1 }]), { ok: true });
  assert.deepEqual(inventory.check(products, [{ id: 1, qty: 2 }]), {
    ok: false,
    msg: 'Rice is out of stock (1 sellable available)'
  });
  assert.deepEqual(inventory.check(products, [{ id: 1, qty: 0 }]), { ok: true });
});

test('CORRECT BEHAVIOUR: stock 4 with 3 reserved allows the remaining sellable unit', function () {
  var products = [{ id: 1, name: 'Rice', stock: 4, reserved: 3 }];

  assert.equal(inventory.getSellableStock(products[0]), 1);
  assert.deepEqual(inventory.check(products, [{ id: 1, qty: 1 }]), { ok: true });
});

test('CORRECT BEHAVIOUR: cancelling a route-shaped pending order restores stock', function () {
  var product = {
    id: 1,
    sku: 'SKU-1',
    name: 'Rice',
    hsn: '1006',
    price: 50,
    stock: 4,
    reserved: 3
  };
  var item = {
    id: product.id,
    sku: product.sku,
    name: product.name,
    hsn: product.hsn,
    price: product.price,
    qty: 1
  };
  var db = {
    products: [product],
    orders: [{
      id: 1001,
      paymentMode: 'cash',
      status: 'pending',
      items: [item],
      total: 50
    }]
  };
  var before = { stock: product.stock, reserved: product.reserved };

  inventory.reserve(db.products, [item]);
  var afterReserve = { stock: product.stock, reserved: product.reserved };
  var result = orders.cancel(db, 1001, 'Characterization test');
  var afterCancel = { stock: product.stock, reserved: product.reserved };

  assert.deepEqual(before, { stock: 4, reserved: 3 });
  assert.deepEqual(afterReserve, { stock: 3, reserved: 3 });
  assert.deepEqual(afterCancel, { stock: 4, reserved: 3 });
  assert.equal(result.ok, true);
  assert.equal(result.order.status, 'cancelled');
});
