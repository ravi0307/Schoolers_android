jest.mock('@/core/api/client', () => ({
  apiClient: {
    get: jest.fn(),
  },
}));

import {apiClient} from '@/core/api/client';
import {parentChildren} from '@/features/parent-marks/api';

const mockGet = apiClient.get as jest.Mock;

describe('parent marks api', () => {
  beforeEach(() => {
    mockGet.mockReset();
  });

  it('maps the shared children contract to the parent-marks filter shape', async () => {
    mockGet.mockResolvedValue({
      data: [
        {
          student_id: 7,
          school_id: 1,
          class_id: 3,
          class_name: 'Grade 5 - A',
          admission_no: 'ADM-7',
          name: 'Asha Rao',
          photo_url: null,
        },
        {
          student_id: 8,
          school_id: 1,
          class_id: 4,
          class_name: null,
          admission_no: 'ADM-8',
          name: 'Rahul Shah',
          photo_url: null,
        },
      ],
    });

    await expect(parentChildren()).resolves.toEqual([
      {
        child_id: 7,
        child_name: 'Asha Rao',
        admission_no: 'ADM-7',
        class_name: 'Grade 5 - A',
      },
      {
        child_id: 8,
        child_name: 'Rahul Shah',
        admission_no: 'ADM-8',
        class_name: '',
      },
    ]);
    expect(mockGet).toHaveBeenCalledWith('/parents/me/children');
  });
});
