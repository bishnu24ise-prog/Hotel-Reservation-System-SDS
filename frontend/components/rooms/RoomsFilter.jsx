/**
 * @name Hotel Room Booking System
 * @author Md. Samiur Rahman (Mukul)
 * @description Hotel Room Booking and Management System Software ~ Developed By Md. Samiur Rahman (Mukul)
 * @copyright ©2023 ― Md. Samiur Rahman (Mukul). All rights reserved.
 * @version v0.0.1
 *
 */

import React, { useEffect, useState } from 'react';
import Title from '../home/Title';

export default function RoomFilter({ ourRooms, setOurFilteredRooms }) {
  const [roomType, setRoomType] = useState('all');
  const [maxPrice, setMaxPrice] = useState(1000);
  const [allowBreakfast, setAllowBreakfast] = useState(false);
  const [allowPets, setAllowPets] = useState(false);

  // apply all selected room filters together
  useEffect(() => {
    const list = Array.isArray(ourRooms) ? ourRooms : [];
    const filteredRooms = list.filter((room) => {
      if (roomType !== 'all' && room.room_type !== roomType) return false;
      if (Number(room.room_price) > Number(maxPrice)) return false;
      if (allowBreakfast && !room.provide_breakfast) return false;
      if (allowPets && !room.allow_pets) return false;
      return true;
    });
    setOurFilteredRooms(filteredRooms);
  }, [ourRooms, roomType, maxPrice, allowBreakfast, allowPets, setOurFilteredRooms]);

  return (
    <section className='filter-container'>
      <Title title='search rooms' />

      <form className='filter-form'>
        {/* select type start */}
        <div className='form-group'>
          <label htmlFor='type'>rooms type</label>
          <select
            className='form-control'
            onChange={(e) => setRoomType(e.target.value)}
            value={roomType}
            name='type'
            id='type'
          >
            <option value='all'>All</option>
            <option value='single'>Single</option>
            <option value='couple'>Couple</option>
            <option value='family'>Family</option>
            <option value='presidential'>Presidential</option>
          </select>
        </div>
        {/* select type end */}

        {/* room price start */}
        <div className='form-group'>
          <label htmlFor='price'>{`max price $ ${maxPrice}`}</label>
          <input
            className='form-control'
            type='range'
            name='price'
            id='price'
            min={100}
            max={1000}
            value={maxPrice}
            onChange={(e) => setMaxPrice(parseInt(e.target.value, 10))}
          />
        </div>
        {/* room price end */}

        {/* extras start */}
        <div className='form-group'>
          {/* breakfast checked */}
          <div className='single-extra'>
            <input
              name='breakfast'
              type='checkbox'
              id='breakfast'
              checked={allowBreakfast}
              onChange={() => setAllowBreakfast(!allowBreakfast)}
            />
            <label htmlFor='breakfast'>breakfast</label>
          </div>

          {/* pets checked */}
          <div className='single-extra'>
            <input
              type='checkbox'
              name='pets'
              id='pets'
              checked={allowPets}
              onChange={() => setAllowPets(!allowPets)}
            />
            <label htmlFor='pets'>pets</label>
          </div>
        </div>
        {/* extras end */}
      </form>
    </section>
  );
}
